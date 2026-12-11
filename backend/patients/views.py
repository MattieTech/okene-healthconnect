import time
from django.db import transaction
from django.db.models import Q
from django.shortcuts import get_object_or_404
from rest_framework import permissions, status
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response
from rest_framework.views import APIView

from audit.services import record_audit_event
from authentication.models import User, UserRole
from authentication.permissions import HasRolePermission
from facilities.models import Facility
from .models import Allergy, MedicalHistory, Patient, PatientConsent, PatientContact
from .serializers import (
    AllergySerializer,
    MedicalHistorySerializer,
    PatientContactSerializer,
    PatientListSerializer,
    PatientUpdateSerializer,
    StaffPatientRegistrationSerializer,
    build_longitudinal_ehr_payload,
)
from .services import find_duplicate_candidates, record_workflow_latency


class PatientListAndRegisterView(APIView):
    """
    GET /api/v1/patients/ — Search & retrieve patient directory (scoped by facility & RBAC).
    POST /api/v1/patients/ — Staff-assisted walk-in patient registration with duplicate detection.
    """

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        started = time.monotonic()
        user: User = request.user
        if not user.has_role_permission("patients:read_demographics"):
            raise PermissionDenied("Your role is not authorised to search the patient registry.")

        qs = Patient.objects.select_related("primary_facility").prefetch_related("allergies").filter(is_active=True)

        q = request.query_params.get("q", "").strip()
        ward = request.query_params.get("ward", "").strip()
        sex = request.query_params.get("sex", "").strip()
        scope = request.query_params.get("scope", "facility").strip()

        # Facility isolation by default; cross-PHC lookup in Okene allowed when explicitly searching by OKN-PHC ID/phone
        if user.facility_id and user.role not in (UserRole.SYSTEM_ADMIN, UserRole.LGA_SUPERVISOR):
            if not (q and scope == "lga_lookup"):
                qs = qs.filter(primary_facility_id=user.facility_id)

        if user.role == UserRole.CHW and user.assigned_ward and not q:
            qs = qs.filter(ward__icontains=user.assigned_ward)

        if q:
            qs = qs.filter(
                Q(patient_number__icontains=q)
                | Q(first_name__icontains=q)
                | Q(last_name__icontains=q)
                | Q(phone__icontains=q)
                | Q(ward__icontains=q)
                | Q(bhcpf_enrolment_id__icontains=q)
            )
        if ward:
            qs = qs.filter(ward__icontains=ward)
        if sex in ("female", "male"):
            qs = qs.filter(sex=sex)

        results = qs[:60]
        data = PatientListSerializer(results, many=True, context={"request": request}).data
        record_workflow_latency(
            metric_name="record_retrieval_ms",
            started_monotonic=started,
            facility=user.facility,
            actor_role=user.role,
        )
        return Response({"count": len(data), "results": data})

    def post(self, request):
        started = time.monotonic()
        user: User = request.user
        if not user.has_role_permission("patients:register"):
            raise PermissionDenied("Only Medical Records Officers, Nurses, and Clinicians can register patients.")

        serializer = StaffPatientRegistrationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        v = serializer.validated_data

        # Duplicate detection check (HOD Section 4.1: never auto-merge; require human verification)
        duplicates = find_duplicate_candidates(
            first_name=v["first_name"],
            last_name=v["last_name"],
            date_of_birth=v["date_of_birth"],
            phone=v.get("phone", ""),
        )
        if duplicates and not v.get("confirm_not_duplicate", False):
            return Response(
                {
                    "code": "DUPLICATE_REVIEW_REQUIRED",
                    "detail": (
                        "Potential existing patient record(s) matched by name, date of birth, or phone number. "
                        "Verify whether the patient is already registered before creating a new OKN-PHC record."
                    ),
                    "duplicate_candidates": duplicates,
                },
                status=status.HTTP_409_CONFLICT,
            )

        target_facility = user.facility
        if not target_facility and v.get("primary_facility_id"):
            target_facility = Facility.objects.filter(pk=v["primary_facility_id"], is_active=True).first()
        if not target_facility:
            target_facility = (
                Facility.objects.filter(is_active=True, is_referral_destination=False).order_by("name").first()
            )
        if not target_facility:
            return Response(
                {"detail": "No active Primary Healthcare Centre is configured yet."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        with transaction.atomic():
            patient = Patient.objects.create(
                primary_facility=target_facility,
                registered_by=user,
                first_name=v["first_name"].strip(),
                middle_name=v.get("middle_name", "").strip(),
                last_name=v["last_name"].strip(),
                date_of_birth=v["date_of_birth"],
                dob_estimated=v.get("dob_estimated", False),
                sex=v["sex"],
                phone=v.get("phone", ""),
                email=v.get("email", "").strip().lower(),
                ward=v["ward"].strip(),
                community=v.get("community", "").strip(),
                address=v.get("address", "").strip(),
                blood_group=v.get("blood_group", ""),
                genotype=v.get("genotype", ""),
                preferred_language=v.get("preferred_language", "en"),
                bhcpf_enrolment_id=v.get("bhcpf_enrolment_id", "").strip(),
                is_vulnerable_priority=v.get("is_vulnerable_priority", False),
            )

            PatientConsent.objects.create(
                patient=patient,
                consent_type="clinical_record_storage",
                granted=True,
                recorded_by=user,
                notes="Recorded during PHC patient registration (NDPA 2023).",
            )
            PatientConsent.objects.create(
                patient=patient,
                consent_type="sms_and_voice_reminders",
                granted=bool(v.get("sms_consent", True)),
                recorded_by=user,
            )

            if v.get("next_of_kin_name") and v.get("next_of_kin_phone"):
                PatientContact.objects.create(
                    patient=patient,
                    contact_type=v.get("contact_type", "next_of_kin"),
                    full_name=v["next_of_kin_name"].strip(),
                    relationship=v.get("next_of_kin_relationship", "").strip() or "Family",
                    phone=v["next_of_kin_phone"],
                    is_primary=True,
                )

            if user.has_role_permission("patients:read_clinical"):
                if v.get("initial_allergy_allergen"):
                    Allergy.objects.create(
                        patient=patient,
                        allergen=v["initial_allergy_allergen"].strip(),
                        severity=v.get("initial_allergy_severity", "moderate"),
                        reaction=v.get("initial_allergy_reaction", "").strip() or "Documented at registration",
                        recorded_by=user,
                    )
                if v.get("initial_chronic_condition"):
                    MedicalHistory.objects.create(
                        patient=patient,
                        condition_name=v["initial_chronic_condition"].strip(),
                        category="chronic",
                        status="active",
                        recorded_by=user,
                    )

            record_audit_event(
                request=request,
                actor=user,
                facility=target_facility,
                action="PATIENT_REGISTERED",
                entity_type="Patient",
                entity_id=str(patient.id),
                details={
                    "patient_number": patient.patient_number,
                    "duplicate_override": bool(duplicates),
                },
            )

        record_workflow_latency(
            metric_name="patient_registration_ms",
            started_monotonic=started,
            facility=target_facility,
            actor_role=user.role,
        )
        return Response(build_longitudinal_ehr_payload(patient, user), status=status.HTTP_201_CREATED)


class DuplicateCheckView(APIView):
    """POST /api/v1/patients/check-duplicates/ — Real-time duplicate candidate check."""

    permission_classes = [HasRolePermission]
    required_permission = "patients:register"

    def post(self, request):
        first_name = str(request.data.get("first_name", "")).strip()
        last_name = str(request.data.get("last_name", "")).strip()
        dob_raw = str(request.data.get("date_of_birth", "")).strip()
        phone = str(request.data.get("phone", "")).strip()

        if not first_name or not last_name or not dob_raw:
            return Response({"duplicate_candidates": []})

        try:
            from datetime import date as dt_date

            dob = dt_date.fromisoformat(dob_raw)
        except ValueError:
            return Response({"duplicate_candidates": []})

        candidates = find_duplicate_candidates(
            first_name=first_name, last_name=last_name, date_of_birth=dob, phone=phone
        )
        return Response({"duplicate_candidates": candidates})


class PatientDetailAndUpdateView(APIView):
    """
    GET /api/v1/patients/<uuid:pk>/ — Role-scoped Longitudinal Patient EHR & Digital QR Card.
    PATCH /api/v1/patients/<uuid:pk>/ — Audited biodata & demographic updates.
    """

    permission_classes = [permissions.IsAuthenticated]

    def _authorize_view(self, user: User, patient: Patient) -> None:
        if user.role == UserRole.PATIENT:
            is_own_or_dep = (
                patient.portal_user_id == user.id
                or patient.contacts.filter(caregiver_user_id=user.id).exists()
            )
            if not is_own_or_dep:
                raise PermissionDenied("Patients may only access their own or linked dependent health records.")
            return

        if not user.has_role_permission("patients:read_demographics"):
            raise PermissionDenied("Your role is not permitted to view individual patient records.")

    def get(self, request, pk):
        started = time.monotonic()
        user: User = request.user
        patient = get_object_or_404(Patient.objects.select_related("primary_facility"), pk=pk, is_active=True)
        self._authorize_view(user, patient)

        payload = build_longitudinal_ehr_payload(patient, user)
        record_audit_event(
            request=request,
            actor=user,
            facility=user.facility or patient.primary_facility,
            action="PATIENT_RECORD_VIEWED",
            entity_type="Patient",
            entity_id=str(patient.id),
            details={
                "patient_number": patient.patient_number,
                "clinical_scope": payload["clinical_access_granted"],
            },
        )
        record_workflow_latency(
            metric_name="record_retrieval_ms",
            started_monotonic=started,
            facility=user.facility or patient.primary_facility,
            actor_role=user.role,
        )
        return Response(payload)

    def patch(self, request, pk):
        user: User = request.user
        if not user.has_role_permission("patients:register"):
            raise PermissionDenied("Only authorised registration or clinical staff can update patient demographics.")

        patient = get_object_or_404(Patient.objects.select_related("primary_facility"), pk=pk, is_active=True)
        serializer = PatientUpdateSerializer(patient, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)

        changed_fields: dict[str, dict[str, str]] = {}
        for field, new_val in serializer.validated_data.items():
            old_val = getattr(patient, field)
            if old_val != new_val:
                changed_fields[field] = {"from": str(old_val), "to": str(new_val)}

        updated = serializer.save()
        if changed_fields:
            record_audit_event(
                request=request,
                actor=user,
                facility=user.facility or updated.primary_facility,
                action="PATIENT_RECORD_UPDATED",
                entity_type="Patient",
                entity_id=str(updated.id),
                details={"patient_number": updated.patient_number, "changes": changed_fields},
            )
        return Response(build_longitudinal_ehr_payload(updated, user))


class PatientQRLookupView(APIView):
    """
    GET /api/v1/patients/by-qr/<uuid:qr_token>/
    Instant record retrieval from an opaque QR Digital Patient Card scan (HOD Section 5.3).
    """

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, qr_token):
        started = time.monotonic()
        user: User = request.user
        if not user.has_role_permission("patients:read_demographics"):
            record_audit_event(
                request=request,
                actor=user,
                action="QR_LOOKUP_DENIED",
                entity_type="Patient",
                details={"qr_token_prefix": str(qr_token)[:8]},
            )
            raise PermissionDenied("Your role is not authorised to scan patient identification cards.")

        patient = get_object_or_404(
            Patient.objects.select_related("primary_facility"),
            qr_token=qr_token,
            is_active=True,
        )
        payload = build_longitudinal_ehr_payload(patient, user)
        record_audit_event(
            request=request,
            actor=user,
            facility=user.facility or patient.primary_facility,
            action="PATIENT_QR_CARD_SCANNED",
            entity_type="Patient",
            entity_id=str(patient.id),
            details={"patient_number": patient.patient_number},
        )
        record_workflow_latency(
            metric_name="qr_lookup_ms",
            started_monotonic=started,
            facility=user.facility or patient.primary_facility,
            actor_role=user.role,
        )
        return Response(payload)


class PatientAllergyCreateView(APIView):
    """POST /api/v1/patients/<uuid:pk>/allergies/ — Restricted to Nurses & Clinicians."""

    permission_classes = [HasRolePermission]
    required_permission = "patients:read_clinical"

    def post(self, request, pk):
        user: User = request.user
        patient = get_object_or_404(Patient, pk=pk, is_active=True)
        serializer = AllergySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        allergy = serializer.save(patient=patient, recorded_by=user)
        record_audit_event(
            request=request,
            actor=user,
            facility=user.facility or patient.primary_facility,
            action="PATIENT_ALLERGY_RECORDED",
            entity_type="Allergy",
            entity_id=str(allergy.id),
            details={"patient_number": patient.patient_number, "allergen": allergy.allergen, "severity": allergy.severity},
        )
        return Response(AllergySerializer(allergy).data, status=status.HTTP_201_CREATED)


class PatientMedicalHistoryCreateView(APIView):
    """POST /api/v1/patients/<uuid:pk>/medical-history/ — Restricted to Nurses & Clinicians."""

    permission_classes = [HasRolePermission]
    required_permission = "patients:read_clinical"

    def post(self, request, pk):
        user: User = request.user
        patient = get_object_or_404(Patient, pk=pk, is_active=True)
        serializer = MedicalHistorySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        if (
            serializer.validated_data.get("sensitivity_level") == "restricted"
            and not user.can_access_sensitive_clinical
        ):
            raise PermissionDenied("Elevated sensitive-record clearance is required to record restricted conditions.")

        entry = serializer.save(patient=patient, recorded_by=user)
        record_audit_event(
            request=request,
            actor=user,
            facility=user.facility or patient.primary_facility,
            action="PATIENT_MEDICAL_HISTORY_RECORDED",
            entity_type="MedicalHistory",
            entity_id=str(entry.id),
            details={"patient_number": patient.patient_number, "category": entry.category},
        )
        return Response(MedicalHistorySerializer(entry).data, status=status.HTTP_201_CREATED)


class PatientContactCreateView(APIView):
    """POST /api/v1/patients/<uuid:pk>/contacts/ — Add Next-of-Kin, Emergency Contact, or Caregiver."""

    permission_classes = [HasRolePermission]
    required_permission = "patients:register"

    def post(self, request, pk):
        user: User = request.user
        patient = get_object_or_404(Patient, pk=pk, is_active=True)
        serializer = PatientContactSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        contact = serializer.save(patient=patient)
        record_audit_event(
            request=request,
            actor=user,
            facility=user.facility or patient.primary_facility,
            action="PATIENT_CONTACT_ADDED",
            entity_type="PatientContact",
            entity_id=str(contact.id),
            details={"patient_number": patient.patient_number, "contact_type": contact.contact_type},
        )
        return Response(PatientContactSerializer(contact).data, status=status.HTTP_201_CREATED)


class MyPatientPortalRecordView(APIView):
    """
    GET /api/v1/patients/my-record/
    Returns the authenticated Patient/Caregiver's own longitudinal EHR, QR SVG card,
    and any dependent child records linked to their caregiver account.
    """

    permission_classes = [HasRolePermission]
    allowed_roles = [UserRole.PATIENT]

    def get(self, request):
        user: User = request.user
        own_patient = Patient.objects.select_related("primary_facility").filter(portal_user=user, is_active=True).first()
        dependent_ids = (
            PatientContact.objects.filter(caregiver_user=user)
            .exclude(patient__portal_user=user)
            .values_list("patient_id", flat=True)
        )
        dependents = Patient.objects.select_related("primary_facility").filter(id__in=dependent_ids, is_active=True)

        return Response(
            {
                "own_record": build_longitudinal_ehr_payload(own_patient, user) if own_patient else None,
                "dependents": [build_longitudinal_ehr_payload(child, user) for child in dependents],
            }
        )
