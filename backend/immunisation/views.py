from datetime import date
from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import generics, permissions, status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from audit.services import record_audit_event
from authentication.models import User, UserRole, normalize_nigerian_phone
from child_health.models import GrowthMeasurement
from facilities.models import Facility
from patients.models import Patient, PatientConsent, PatientContact
from recommendations.models import FollowUpTask
from .models import ImmunisationRecord, VaccineSchedule
from .serializers import (
    AdministerVaccineSerializer,
    ChildRegisterSerializer,
    DefaulterTaskReadSerializer,
    GrowthMeasurementCreateSerializer,
    ImmunisationRecordReadSerializer,
    ResolveDefaulterTaskSerializer,
    VaccineScheduleSerializer,
)
from .services import (
    classify_muac_nutrition,
    generate_npi_schedule_for_child,
    run_immunisation_defaulter_tracking,
)


def _resolve_facility(user: User, patient: Patient | None = None) -> Facility:
    if user.facility:
        return user.facility
    if patient and patient.primary_facility:
        return patient.primary_facility
    return Facility.objects.filter(is_active=True, is_referral_destination=False).first()


class VaccineScheduleListView(generics.ListAPIView):
    queryset = VaccineSchedule.objects.filter(is_active=True)
    serializer_class = VaccineScheduleSerializer
    permission_classes = [permissions.AllowAny]


class ChildRegisterAndListView(APIView):
    """
    GET / POST /api/v1/immunisation/children/
    Registers a child with caregiver link and auto-generates Nigerian NPI vaccination schedule.
    """

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user: User = request.user
        if not (
            user.has_role_permission("child_immunisation:read")
            or user.has_role_permission("child_immunisation:defaulters")
            or user.role in (UserRole.LGA_SUPERVISOR, UserRole.SYSTEM_ADMIN)
        ):
            raise PermissionDenied("Your role is not permitted to access child health records.")

        today = date.today()
        five_years_ago = date(today.year - 5, today.month, min(today.day, 28))
        qs = Patient.objects.select_related("primary_facility").filter(
            is_active=True, date_of_birth__gte=five_years_ago
        )
        if user.facility_id and user.role not in (UserRole.SYSTEM_ADMIN, UserRole.LGA_SUPERVISOR):
            qs = qs.filter(primary_facility_id=user.facility_id)

        if user.role in (UserRole.LGA_SUPERVISOR, UserRole.SYSTEM_ADMIN):
            return Response(
                {
                    "deidentified_mode": True,
                    "under_five_count": qs.count(),
                    "overdue_doses_count": ImmunisationRecord.objects.filter(status="overdue").count(),
                    "administered_doses_count": ImmunisationRecord.objects.filter(status="administered").count(),
                    "results": [],
                }
            )

        children_data = []
        for child in qs[:40]:
            recs = ImmunisationRecord.objects.select_related("vaccine_schedule", "administered_by").filter(
                patient=child
            )
            growth = GrowthMeasurement.objects.filter(patient=child).first()
            caregiver = child.contacts.filter(contact_type="caregiver").first() or child.contacts.first()
            children_data.append(
                {
                    "id": str(child.id),
                    "patient_number": child.patient_number,
                    "full_name": child.full_name,
                    "date_of_birth": child.date_of_birth.isoformat(),
                    "sex": child.sex,
                    "ward": child.ward,
                    "caregiver_name": caregiver.full_name if caregiver else "",
                    "caregiver_phone": caregiver.phone if caregiver else child.phone,
                    "latest_nutrition_status": growth.nutrition_classification if growth else "not_assessed",
                    "latest_weight_kg": float(growth.weight_kg) if growth else None,
                    "immunisations": ImmunisationRecordReadSerializer(recs, many=True).data,
                }
            )

        return Response(
            {
                "deidentified_mode": False,
                "under_five_count": len(children_data),
                "results": children_data,
            }
        )

    def post(self, request):
        user: User = request.user
        if not user.has_role_permission("child_immunisation:write"):
            raise PermissionDenied("Only Nurses/Midwives and Clinicians can register child immunisation profiles.")

        serializer = ChildRegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        v = serializer.validated_data

        norm_phone = normalize_nigerian_phone(v["caregiver_phone"])
        if not norm_phone:
            raise ValidationError({"caregiver_phone": "Enter a valid Nigerian caregiver phone number."})

        facility = _resolve_facility(user)

        with transaction.atomic():
            child = Patient.objects.create(
                primary_facility=facility,
                registered_by=user,
                first_name=v["first_name"].strip(),
                last_name=v["last_name"].strip(),
                date_of_birth=v["date_of_birth"],
                sex=v["sex"],
                phone=norm_phone,
                ward=v["ward"].strip(),
                is_vulnerable_priority=True,
            )
            PatientContact.objects.create(
                patient=child,
                contact_type="caregiver",
                full_name=v["caregiver_name"].strip(),
                relationship=v.get("caregiver_relationship", "Mother").strip(),
                phone=norm_phone,
                receives_sms_reminders=bool(v.get("sms_consent", True)),
                is_primary=True,
            )
            PatientConsent.objects.create(
                patient=child,
                consent_type="sms_and_voice_reminders",
                granted=bool(v.get("sms_consent", True)),
                recorded_by=user,
            )
            schedule_recs = generate_npi_schedule_for_child(child)

            record_audit_event(
                request=request,
                actor=user,
                facility=facility,
                action="CHILD_REGISTERED_NPI_SCHEDULED",
                entity_type="Patient",
                entity_id=str(child.id),
                details={"patient_number": child.patient_number, "vaccines_scheduled": len(schedule_recs)},
            )

        return Response(
            {
                "id": str(child.id),
                "patient_number": child.patient_number,
                "full_name": child.full_name,
                "vaccines_scheduled": len(schedule_recs),
            },
            status=status.HTTP_201_CREATED,
        )


class AdministerVaccineView(APIView):
    """POST /api/v1/immunisation/records/<uuid:pk>/administer/ — Record vaccine dose & batch."""

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        user: User = request.user
        if not user.has_role_permission("child_immunisation:write"):
            raise PermissionDenied("Only Nurses/Midwives and Clinicians can record vaccine administration.")

        rec = get_object_or_404(
            ImmunisationRecord.objects.select_related("patient", "patient__primary_facility", "vaccine_schedule"),
            pk=pk,
        )
        serializer = AdministerVaccineSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        v = serializer.validated_data

        facility = _resolve_facility(user, rec.patient)
        with transaction.atomic():
            rec.facility = facility
            rec.administered_by = user
            rec.date_administered = v["date_administered"]
            rec.batch_number_text = v["batch_number_text"].strip()
            rec.aefi_observed = v.get("aefi_observed", False)
            rec.notes = v.get("notes", "").strip()
            rec.status = "administered"
            rec.save()

            # Automatically resolve matching CHW defaulter follow-up task if open
            FollowUpTask.objects.filter(
                patient=rec.patient,
                task_type="immunisation_defaulter",
                status__in=["pending", "in_progress"],
                reason__icontains=rec.vaccine_schedule.vaccine_code,
            ).update(
                status="completed",
                completed_at=timezone.now(),
                outcome_notes=f"Vaccine administered at {facility.name} (Batch {rec.batch_number_text}).",
            )

            record_audit_event(
                request=request,
                actor=user,
                facility=facility,
                action="VACCINE_ADMINISTERED",
                entity_type="ImmunisationRecord",
                entity_id=str(rec.id),
                details={
                    "patient_number": rec.patient.patient_number,
                    "vaccine_code": rec.vaccine_schedule.vaccine_code,
                    "batch_number": rec.batch_number_text,
                },
            )

        return Response(ImmunisationRecordReadSerializer(rec).data)


class GrowthMeasurementListCreateView(APIView):
    """GET / POST /api/v1/immunisation/growth/ — Child weight, height, and MUAC nutrition assessment."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user: User = request.user
        if not user.has_role_permission("child_immunisation:read"):
            raise PermissionDenied("Your role is not permitted to view child growth measurements.")
        qs = GrowthMeasurement.objects.select_related("patient", "recorded_by").all()
        if user.facility_id:
            qs = qs.filter(facility_id=user.facility_id)
        data = [
            {
                "id": str(g.id),
                "patient": str(g.patient_id),
                "patient_number": g.patient.patient_number,
                "patient_name": g.patient.full_name,
                "measured_date": g.measured_date.isoformat(),
                "age_in_months": float(g.age_in_months),
                "weight_kg": float(g.weight_kg),
                "height_cm": float(g.height_cm) if g.height_cm else None,
                "muac_cm": float(g.muac_cm) if g.muac_cm else None,
                "nutrition_classification": g.nutrition_classification,
                "feeding_practice": g.feeding_practice,
            }
            for g in qs[:40]
        ]
        return Response({"results": data})

    def post(self, request):
        user: User = request.user
        if not user.has_role_permission("child_immunisation:write"):
            raise PermissionDenied("Only Nurses/Midwives and Clinicians can record child growth measurements.")

        serializer = GrowthMeasurementCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        v = serializer.validated_data

        child = get_object_or_404(Patient.objects.select_related("primary_facility"), pk=v["patient_id"], is_active=True)
        facility = _resolve_facility(user, child)
        measured_date = v["measured_date"]
        age_months = round(max((measured_date - child.date_of_birth).days / 30.4375, 0.0), 1)
        muac_val = float(v["muac_cm"]) if v.get("muac_cm") is not None else None
        nutrition_class = classify_muac_nutrition(muac_val)

        gm = GrowthMeasurement.objects.create(
            patient=child,
            facility=facility,
            recorded_by=user,
            measured_date=measured_date,
            age_in_months=age_months,
            weight_kg=v["weight_kg"],
            height_cm=v.get("height_cm"),
            head_circumference_cm=v.get("head_circumference_cm"),
            muac_cm=v.get("muac_cm"),
            nutrition_classification=nutrition_class,
            feeding_practice=v.get("feeding_practice", ""),
            notes=v.get("notes", ""),
        )
        record_audit_event(
            request=request,
            actor=user,
            facility=facility,
            action="CHILD_GROWTH_RECORDED",
            entity_type="GrowthMeasurement",
            entity_id=str(gm.id),
            details={"patient_number": child.patient_number, "nutrition": nutrition_class},
        )
        return Response(
            {
                "id": str(gm.id),
                "age_in_months": float(gm.age_in_months),
                "nutrition_classification": gm.nutrition_classification,
            },
            status=status.HTTP_201_CREATED,
        )


class DefaulterListAndSweepView(APIView):
    """
    GET /api/v1/immunisation/defaulters/ — Lists overdue immunisations & CHW defaulter follow-up tasks.
    POST /api/v1/immunisation/defaulters/ — Runs automated defaulter tracking sweep.
    """

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user: User = request.user
        if not (
            user.has_role_permission("child_immunisation:read")
            or user.has_role_permission("child_immunisation:defaulters")
            or user.role in (UserRole.SYSTEM_ADMIN, UserRole.LGA_SUPERVISOR)
        ):
            raise PermissionDenied("Your role is not permitted to view immunisation defaulter lists.")

        overdue_recs = ImmunisationRecord.objects.select_related("patient", "vaccine_schedule").filter(status="overdue")
        tasks_qs = FollowUpTask.objects.select_related("patient", "assigned_to").filter(
            task_type="immunisation_defaulter"
        )
        if user.facility_id and user.role not in (UserRole.SYSTEM_ADMIN, UserRole.LGA_SUPERVISOR):
            overdue_recs = overdue_recs.filter(patient__primary_facility_id=user.facility_id)
            tasks_qs = tasks_qs.filter(facility_id=user.facility_id)

        if user.role == UserRole.CHW and user.assigned_ward:
            ward_key = user.assigned_ward.split("/")[0].strip()
            tasks_qs = tasks_qs.filter(patient__ward__icontains=ward_key)

        return Response(
            {
                "overdue_vaccines": ImmunisationRecordReadSerializer(overdue_recs[:50], many=True).data,
                "follow_up_tasks": DefaulterTaskReadSerializer(tasks_qs[:50], many=True).data,
            }
        )

    def post(self, request):
        user: User = request.user
        if not (
            user.has_role_permission("child_immunisation:write")
            or user.role in (UserRole.PHC_ADMIN, UserRole.SYSTEM_ADMIN)
        ):
            raise PermissionDenied("Your role cannot initiate immunisation defaulter tracking sweeps.")

        fac = None if user.role == UserRole.SYSTEM_ADMIN else user.facility
        summary = run_immunisation_defaulter_tracking(facility=fac, actor=user, request=request)
        return Response(summary)


class ResolveDefaulterTaskView(APIView):
    """POST /api/v1/immunisation/defaulters/<uuid:task_id>/resolve/ — CHW / Nurse records follow-up outcome."""

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, task_id):
        user: User = request.user
        if not (
            user.has_role_permission("followups:write")
            or user.has_role_permission("child_immunisation:write")
        ):
            raise PermissionDenied("Only Community Health Workers, Nurses, and Clinicians can log follow-up outcomes.")

        task = get_object_or_404(FollowUpTask.objects.select_related("patient", "facility"), pk=task_id)
        serializer = ResolveDefaulterTaskSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        v = serializer.validated_data

        task.status = v["status"]
        task.outcome_notes = v["outcome_notes"].strip()
        if v["status"] in ("completed", "unreachable"):
            task.completed_at = timezone.now()
        task.save()

        record_audit_event(
            request=request,
            actor=user,
            facility=task.facility,
            action="DEFAULTER_FOLLOWUP_UPDATED",
            entity_type="FollowUpTask",
            entity_id=str(task.id),
            details={"status": task.status, "patient_number": task.patient.patient_number},
        )
        return Response(DefaulterTaskReadSerializer(task).data)
