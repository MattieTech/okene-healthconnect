from django.db import transaction
from django.db.models import Count, Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import generics, permissions, status
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response
from rest_framework.views import APIView

from appointments.models import Appointment
from audit.services import record_audit_event
from authentication.models import User, UserRole
from authentication.permissions import HasRolePermission
from facilities.models import Facility
from patients.models import Patient
from pharmacy.models import Drug, Prescription, PrescriptionItem
from .models import Diagnosis, Visit, VitalSign
from .serializers import (
    DiagnosisReadSerializer,
    DrugFormularySerializer,
    VisitCreateSerializer,
    VisitReadSerializer,
    VitalSignCreateSerializer,
    VitalSignReadSerializer,
)
from .services import (
    build_chronic_monitoring_summary,
    evaluate_vital_sign_flags,
    generate_visit_number,
    trigger_chronic_monitoring_alerts,
)


def _resolve_facility(user: User, patient: Patient | None = None) -> Facility:
    fac = user.resolve_operating_facility()
    if fac:
        return fac
    if user.is_lga_wide_scope() and patient and patient.primary_facility:
        return patient.primary_facility
    raise PermissionDenied("No healthcare facility is currently assigned to your account.")


class VisitListAndCreateView(APIView):
    """
    GET /api/v1/consultations/visits/ — List clinical consultations (strictly clinical roles).
    POST /api/v1/consultations/visits/ — Document outpatient consultation + vitals + diagnoses + prescription.
    """

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user: User = request.user
        if not user.has_role_permission("patients:read_clinical"):
            raise PermissionDenied("Your role is not permitted to view clinical consultations.")

        qs = Visit.objects.select_related("patient", "facility", "attending_staff").prefetch_related(
            "vital_signs", "diagnoses"
        )
        auth_fac_ids = user.get_authorized_facility_ids()
        if auth_fac_ids is not None:
            qs = qs.filter(facility_id__in=auth_fac_ids)

        if not user.can_access_sensitive_clinical:
            qs = qs.exclude(sensitivity_level="restricted")

        patient_id = request.query_params.get("patient", "").strip()
        visit_type = request.query_params.get("visit_type", "").strip()
        q = request.query_params.get("q", "").strip()

        if patient_id:
            qs = qs.filter(patient_id=patient_id)
        if visit_type:
            qs = qs.filter(visit_type=visit_type)
        if q:
            qs = qs.filter(
                Q(visit_number__icontains=q)
                | Q(patient__patient_number__icontains=q)
                | Q(patient__first_name__icontains=q)
                | Q(patient__last_name__icontains=q)
                | Q(chief_complaint__icontains=q)
            )

        items = qs[:50]
        return Response(
            {
                "count": len(items),
                "results": VisitReadSerializer(
                    items,
                    many=True,
                    context={"include_restricted": user.can_access_sensitive_clinical},
                ).data,
            }
        )

    def post(self, request):
        user: User = request.user
        if not user.has_role_permission("consultations:write"):
            raise PermissionDenied("Only Medical Officers / Clinicians can author outpatient consultations and diagnoses.")

        raw_data = dict(request.data)
        if isinstance(raw_data.get("vitals"), dict) and "patient_id" not in raw_data["vitals"]:
            raw_data["vitals"] = {**raw_data["vitals"], "patient_id": raw_data.get("patient_id")}

        serializer = VisitCreateSerializer(data=raw_data)
        serializer.is_valid(raise_exception=True)
        v = serializer.validated_data

        patient = get_object_or_404(Patient.objects.select_related("primary_facility"), pk=v["patient_id"], is_active=True)
        facility = _resolve_facility(user, patient)

        diagnoses_input = v.get("diagnoses", [])
        requires_sensitive = v["sensitivity_level"] == "restricted" or any(
            d.get("disease_category") == "hiv_related" or d.get("sensitivity_level") == "restricted"
            for d in diagnoses_input
        )
        if requires_sensitive and not user.can_access_sensitive_clinical:
            raise PermissionDenied(
                "Elevated sensitive-record clearance is required to document HIV-related or restricted consultations."
            )

        appointment = None
        if v.get("appointment_id"):
            appointment = Appointment.objects.filter(pk=v["appointment_id"], patient=patient).first()

        now = timezone.now()
        effective_sensitivity = "restricted" if requires_sensitive else "standard"

        with transaction.atomic():
            started_at = (
                appointment.consultation_started_at
                if appointment and appointment.consultation_started_at
                else now
            )
            ended_at = now if v.get("complete_appointment", True) else None

            visit = Visit.objects.create(
                visit_number=generate_visit_number(),
                patient=patient,
                facility=facility,
                appointment=appointment,
                attending_staff=user,
                visit_type=v["visit_type"],
                sensitivity_level=effective_sensitivity,
                chief_complaint=v["chief_complaint"].strip(),
                history_of_present_illness=v.get("history_of_present_illness", "").strip(),
                physical_examination=v.get("physical_examination", "").strip(),
                clinical_assessment=v.get("clinical_assessment", "").strip(),
                treatment_plan=v.get("treatment_plan", "").strip(),
                follow_up_date=v.get("follow_up_date"),
                outcome=v["outcome"],
                consultation_started_at=started_at,
                consultation_ended_at=ended_at,
            )

            new_diag_cats: set[str] = set()
            for d_in in diagnoses_input:
                d_sens = (
                    "restricted"
                    if (d_in["disease_category"] == "hiv_related" or d_in.get("sensitivity_level") == "restricted")
                    else "standard"
                )
                is_chronic = bool(d_in.get("is_chronic_enrolled")) or d_in["disease_category"] in (
                    "hypertension",
                    "diabetes",
                    "tuberculosis",
                    "hiv_related",
                )
                Diagnosis.objects.create(
                    visit=visit,
                    patient=patient,
                    diagnosed_by=user,
                    icd_code=d_in.get("icd_code", "").strip(),
                    disease_category=d_in["disease_category"],
                    certainty=d_in.get("certainty", "confirmed"),
                    title=d_in["title"].strip(),
                    clinical_notes=d_in.get("clinical_notes", "").strip(),
                    is_chronic_enrolled=is_chronic,
                    medication_adherence=d_in.get("medication_adherence", ""),
                    next_review_date=d_in.get("next_review_date") or v.get("follow_up_date"),
                    sensitivity_level=d_sens,
                )
                new_diag_cats.add(d_in["disease_category"])

            if v.get("vitals"):
                vs_in = v["vitals"]
                vital = VitalSign(
                    visit=visit,
                    patient=patient,
                    recorded_by=user,
                    systolic_bp=vs_in.get("systolic_bp"),
                    diastolic_bp=vs_in.get("diastolic_bp"),
                    temperature_c=vs_in.get("temperature_c"),
                    pulse_bpm=vs_in.get("pulse_bpm"),
                    respiratory_rate=vs_in.get("respiratory_rate"),
                    spo2_pct=vs_in.get("spo2_pct"),
                    weight_kg=vs_in.get("weight_kg"),
                    height_cm=vs_in.get("height_cm"),
                    muac_cm=vs_in.get("muac_cm"),
                    blood_glucose_mmol=vs_in.get("blood_glucose_mmol"),
                    glucose_context=vs_in.get("glucose_context", ""),
                )
                flags = evaluate_vital_sign_flags(vital)
                vital.is_abnormal = len(flags) > 0
                vital.save()
                trigger_chronic_monitoring_alerts(
                    patient=patient,
                    facility=facility,
                    vital=vital,
                    flags=flags,
                    newly_added_categories=new_diag_cats,
                )

            rx_lines = v.get("prescription_items", [])
            if rx_lines:
                rx = Prescription.objects.create(
                    visit=visit,
                    patient=patient,
                    facility=facility,
                    prescribed_by=user,
                    status="pending",
                    clinical_notes=v.get("prescription_notes", "").strip(),
                )
                for line in rx_lines:
                    PrescriptionItem.objects.create(
                        prescription=rx,
                        drug_id=line["drug_id"],
                        dosage_instruction=line["dosage_instruction"].strip(),
                        frequency=line["frequency"].strip(),
                        duration_days=line["duration_days"],
                        quantity_prescribed=line["quantity_prescribed"],
                    )

            if appointment and appointment.status != "completed":
                if not appointment.checked_in_at:
                    appointment.checked_in_at = started_at
                appointment.consultation_started_at = started_at
                appointment.assigned_clinician = user
                if v.get("complete_appointment", True):
                    appointment.consultation_ended_at = now
                    appointment.status = "completed"
                else:
                    appointment.status = "in_consultation"
                appointment.save()

            record_audit_event(
                request=request,
                actor=user,
                facility=facility,
                action="CONSULTATION_RECORDED",
                entity_type="Visit",
                entity_id=str(visit.id),
                details={
                    "visit_number": visit.visit_number,
                    "patient_number": patient.patient_number,
                    "diagnoses_count": len(diagnoses_input),
                    "prescription_items_count": len(rx_lines),
                    "sensitivity": effective_sensitivity,
                },
            )

        return Response(
            VisitReadSerializer(
                visit, context={"include_restricted": user.can_access_sensitive_clinical}
            ).data,
            status=status.HTTP_201_CREATED,
        )


class VisitDetailView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, pk):
        user: User = request.user
        if not user.has_role_permission("patients:read_clinical"):
            raise PermissionDenied("Your role is not permitted to view clinical consultation details.")
        visit = get_object_or_404(
            Visit.objects.select_related("patient", "facility", "attending_staff").prefetch_related(
                "vital_signs", "diagnoses"
            ),
            pk=pk,
        )
        if visit.sensitivity_level == "restricted" and not user.can_access_sensitive_clinical:
            raise PermissionDenied("Sensitive clinical clearance is required to view this encounter.")

        record_audit_event(
            request=request,
            actor=user,
            facility=visit.facility,
            action="CONSULTATION_VIEWED",
            entity_type="Visit",
            entity_id=str(visit.id),
        )
        return Response(
            VisitReadSerializer(
                visit, context={"include_restricted": user.can_access_sensitive_clinical}
            ).data
        )


class VitalSignListAndCreateView(APIView):
    """
    GET / POST /api/v1/consultations/vitals/
    Permitted for Nurses/Midwives (triage & observations) and Clinicians.
    """

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user: User = request.user
        if not user.has_role_permission("patients:read_clinical"):
            raise PermissionDenied("Your role is not permitted to inspect patient vital signs.")
        qs = VitalSign.objects.select_related("patient", "recorded_by").all()
        if user.facility_id and user.role != UserRole.SYSTEM_ADMIN:
            qs = qs.filter(patient__primary_facility_id=user.facility_id)
        patient_id = request.query_params.get("patient", "").strip()
        if patient_id:
            qs = qs.filter(patient_id=patient_id)
        items = qs[:50]
        return Response({"count": len(items), "results": VitalSignReadSerializer(items, many=True).data})

    def post(self, request):
        user: User = request.user
        if not (user.has_role_permission("vitals:write") or user.has_role_permission("consultations:write")):
            raise PermissionDenied("Only Nurses/Midwives and Clinicians can record clinical vital signs.")

        serializer = VitalSignCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        v = serializer.validated_data

        patient = get_object_or_404(Patient.objects.select_related("primary_facility"), pk=v["patient_id"], is_active=True)
        facility = _resolve_facility(user, patient)
        visit = Visit.objects.filter(pk=v["visit_id"], patient=patient).first() if v.get("visit_id") else None

        vital = VitalSign(
            visit=visit,
            patient=patient,
            recorded_by=user,
            systolic_bp=v.get("systolic_bp"),
            diastolic_bp=v.get("diastolic_bp"),
            temperature_c=v.get("temperature_c"),
            pulse_bpm=v.get("pulse_bpm"),
            respiratory_rate=v.get("respiratory_rate"),
            spo2_pct=v.get("spo2_pct"),
            weight_kg=v.get("weight_kg"),
            height_cm=v.get("height_cm"),
            muac_cm=v.get("muac_cm"),
            blood_glucose_mmol=v.get("blood_glucose_mmol"),
            glucose_context=v.get("glucose_context", ""),
        )
        flags = evaluate_vital_sign_flags(vital)
        vital.is_abnormal = len(flags) > 0
        vital.save()

        alerts = trigger_chronic_monitoring_alerts(
            patient=patient, facility=facility, vital=vital, flags=flags
        )
        record_audit_event(
            request=request,
            actor=user,
            facility=facility,
            action="VITAL_SIGNS_RECORDED",
            entity_type="VitalSign",
            entity_id=str(vital.id),
            details={
                "patient_number": patient.patient_number,
                "is_abnormal": vital.is_abnormal,
                "alerts_triggered": len(alerts),
            },
        )
        return Response(VitalSignReadSerializer(vital).data, status=status.HTTP_201_CREATED)


class DiseaseRegisterView(APIView):
    """
    GET /api/v1/consultations/disease-register/
    Communicable & Non-Communicable Disease register (Malaria, TB, HIV, HTN, DM, Respiratory, Diarrhoeal)
    with category breakdown and overdue chronic review filters.
    """

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user: User = request.user
        if not (
            user.has_role_permission("patients:read_clinical")
            or user.role in (UserRole.LGA_SUPERVISOR, UserRole.SYSTEM_ADMIN)
        ):
            raise PermissionDenied("Your role is not permitted to access clinical disease registers.")

        qs = Diagnosis.objects.select_related("patient", "visit__facility", "diagnosed_by").all()
        if user.facility_id and user.role not in (UserRole.SYSTEM_ADMIN, UserRole.LGA_SUPERVISOR):
            qs = qs.filter(visit__facility_id=user.facility_id)

        if not user.can_access_sensitive_clinical:
            qs = qs.exclude(sensitivity_level="restricted").exclude(disease_category="hiv_related")

        category = request.query_params.get("category", "").strip()
        overdue_only = request.query_params.get("overdue_only", "").lower() in ("1", "true")
        adherence = request.query_params.get("adherence", "").strip()

        summary_counts = list(
            qs.values("disease_category").annotate(total=Count("id")).order_by("-total")
        )

        if category:
            qs = qs.filter(disease_category=category)
        if overdue_only:
            qs = qs.filter(next_review_date__lt=timezone.localdate())
        if adherence:
            qs = qs.filter(medication_adherence=adherence)

        # LGA Supervisor / System Admin receive de-identified disease surveillance counts unless authorised
        if user.role in (UserRole.LGA_SUPERVISOR, UserRole.SYSTEM_ADMIN):
            return Response(
                {
                    "deidentified_mode": True,
                    "category_counts": summary_counts,
                    "total_cases": qs.count(),
                    "results": [],
                }
            )

        items = qs[:60]
        return Response(
            {
                "deidentified_mode": False,
                "category_counts": summary_counts,
                "total_cases": len(items),
                "results": DiagnosisReadSerializer(items, many=True).data,
            }
        )


class ChronicMonitoringView(APIView):
    """
    GET /api/v1/consultations/chronic-monitoring/<uuid:patient_id>/
    Returns longitudinal BP, blood glucose, BMI, adherence & preventive alerts (HOD Section 4.5).
    """

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, patient_id):
        user: User = request.user
        patient = get_object_or_404(Patient.objects.select_related("primary_facility"), pk=patient_id, is_active=True)

        is_own = user.role == UserRole.PATIENT and patient.portal_user_id == user.id
        if not (user.has_role_permission("patients:read_clinical") or is_own):
            raise PermissionDenied("Your role is not permitted to view longitudinal chronic monitoring charts.")

        include_restricted = bool(user.can_access_sensitive_clinical or is_own)
        payload = build_chronic_monitoring_summary(patient, include_restricted=include_restricted)
        record_audit_event(
            request=request,
            actor=user,
            facility=user.facility or patient.primary_facility,
            action="CHRONIC_MONITORING_VIEWED",
            entity_type="Patient",
            entity_id=str(patient.id),
        )
        return Response(payload)


class EssentialDrugFormularyView(generics.ListAPIView):
    """GET /api/v1/consultations/drugs/ — Lists active essential drugs for clinician prescribing."""

    queryset = Drug.objects.filter(is_active=True)
    serializer_class = DrugFormularySerializer
    permission_classes = [HasRolePermission]
    required_permission = ["consultations:write", "prescriptions:read", "pharmacy:inventory"]
