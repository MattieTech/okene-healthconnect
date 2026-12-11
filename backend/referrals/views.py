from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import permissions, status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from audit.services import record_audit_event
from authentication.models import User, UserRole
from facilities.models import Facility
from patients.models import Patient
from recommendations.models import FollowUpTask
from .models import CounterReferral, Referral
from .serializers import (
    CounterReferralCreateSerializer,
    ReferralCreateSerializer,
    ReferralReadSerializer,
    ReferralStatusSerializer,
)


def generate_referral_number() -> str:
    year = timezone.now().year
    prefix = f"REF-OKN-{year}-"
    with transaction.atomic():
        latest = (
            Referral.objects.select_for_update()
            .filter(referral_number__startswith=prefix)
            .order_by("-referral_number")
            .values_list("referral_number", flat=True)
            .first()
        )
        seq = 1
        if latest:
            try:
                seq = int(latest.split("-")[-1]) + 1
            except ValueError:
                seq = Referral.objects.filter(referral_number__startswith=prefix).count() + 1
        return f"{prefix}{seq:04d}"


def _resolve_facility(user: User, patient: Patient | None = None) -> Facility:
    if user.facility:
        return user.facility
    if patient and patient.primary_facility:
        return patient.primary_facility
    return Facility.objects.filter(is_active=True, is_referral_destination=False).first()


class ReferralListAndCreateView(APIView):
    """GET / POST /api/v1/referrals/ — Electronic Referral creation & tracking (HOD Section 4.8)."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user: User = request.user
        if not (
            user.has_role_permission("referrals:write")
            or user.has_role_permission("referrals:read")
            or user.role in (UserRole.PHC_ADMIN, UserRole.LGA_SUPERVISOR, UserRole.SYSTEM_ADMIN)
        ):
            raise PermissionDenied("Your role is not permitted to access electronic referrals.")

        qs = Referral.objects.select_related(
            "patient", "source_facility", "destination_facility", "referred_by", "counter_referral"
        ).all()
        if user.facility_id and user.role not in (UserRole.SYSTEM_ADMIN, UserRole.LGA_SUPERVISOR):
            qs = qs.filter(source_facility_id=user.facility_id)

        if user.role in (UserRole.LGA_SUPERVISOR, UserRole.SYSTEM_ADMIN):
            return Response(
                {
                    "deidentified_mode": True,
                    "total_referrals": qs.count(),
                    "completed_counter_referrals": qs.filter(status="completed").count(),
                    "did_not_attend_count": qs.filter(status="did_not_attend").count(),
                    "results": [],
                }
            )

        items = qs[:60]
        return Response(
            {
                "deidentified_mode": False,
                "total_referrals": len(items),
                "results": ReferralReadSerializer(items, many=True).data,
            }
        )

    def post(self, request):
        user: User = request.user
        if user.role not in (UserRole.CLINICIAN, UserRole.NURSE_MIDWIFE):
            raise PermissionDenied("Only Clinicians and Nurses/Midwives can issue electronic referrals.")

        serializer = ReferralCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        v = serializer.validated_data

        patient = get_object_or_404(Patient.objects.select_related("primary_facility"), pk=v["patient_id"], is_active=True)
        source_fac = _resolve_facility(user, patient)
        dest_fac = get_object_or_404(Facility, pk=v["destination_facility_id"], is_active=True)

        if source_fac.id == dest_fac.id:
            raise ValidationError({"destination_facility_id": "Destination facility must differ from the referring PHC."})

        referral = Referral.objects.create(
            referral_number=generate_referral_number(),
            patient=patient,
            source_facility=source_fac,
            destination_facility=dest_fac,
            referred_by=user,
            urgency=v["urgency"],
            reason_for_referral=v["reason_for_referral"].strip(),
            provisional_diagnosis=v["provisional_diagnosis"].strip(),
            clinical_summary=v["clinical_summary"].strip(),
            pre_referral_treatment=v.get("pre_referral_treatment", "").strip(),
        )
        record_audit_event(
            request=request,
            actor=user,
            facility=source_fac,
            action="ELECTRONIC_REFERRAL_ISSUED",
            entity_type="Referral",
            entity_id=str(referral.id),
            details={
                "referral_number": referral.referral_number,
                "destination": dest_fac.name,
                "urgency": referral.urgency,
            },
        )
        return Response(ReferralReadSerializer(referral).data, status=status.HTTP_201_CREATED)


class ReferralStatusUpdateView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        user: User = request.user
        if user.role not in (UserRole.CLINICIAN, UserRole.NURSE_MIDWIFE, UserRole.PHC_ADMIN, UserRole.RECORDS_OFFICER):
            raise PermissionDenied("Your role cannot update referral attendance status.")

        referral = get_object_or_404(
            Referral.objects.select_related("patient", "source_facility", "destination_facility"), pk=pk
        )
        serializer = ReferralStatusSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        new_status = serializer.validated_data["status"]

        referral.status = new_status
        if new_status == "patient_attended":
            referral.attended_at = timezone.now()
        referral.save()

        if new_status == "did_not_attend":
            FollowUpTask.objects.create(
                patient=referral.patient,
                facility=referral.source_facility,
                task_type="referral_tracking",
                priority="high",
                reason=(
                    f"Patient did not attend {referral.destination_facility.name} for referral "
                    f"{referral.referral_number} ({referral.provisional_diagnosis})."
                ),
                due_date=timezone.localdate(),
            )

        record_audit_event(
            request=request,
            actor=user,
            facility=referral.source_facility,
            action="REFERRAL_STATUS_UPDATED",
            entity_type="Referral",
            entity_id=str(referral.id),
            details={"status": new_status},
        )
        return Response(ReferralReadSerializer(referral).data)


class CounterReferralCreateView(APIView):
    """POST /api/v1/referrals/<uuid:pk>/counter-referral/ — Records hospital feedback & closes referral loop."""

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        user: User = request.user
        if user.role not in (UserRole.CLINICIAN, UserRole.NURSE_MIDWIFE):
            raise PermissionDenied("Only Clinicians and Nurses/Midwives can record counter-referral outcomes.")

        referral = get_object_or_404(
            Referral.objects.select_related("patient", "source_facility", "destination_facility"), pk=pk
        )
        if hasattr(referral, "counter_referral"):
            raise ValidationError({"detail": "Counter-referral feedback has already been recorded."})

        serializer = CounterReferralCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        v = serializer.validated_data

        with transaction.atomic():
            CounterReferral.objects.create(
                referral=referral,
                recorded_by=user,
                receiving_clinician_name=v["receiving_clinician_name"].strip(),
                final_diagnosis=v["final_diagnosis"].strip(),
                treatment_provided=v["treatment_provided"].strip(),
                phc_follow_up_plan=v["phc_follow_up_plan"].strip(),
                outcome_status=v.get("outcome_status", "stabilised_for_phc_followup"),
            )
            referral.status = "completed"
            if not referral.attended_at:
                referral.attended_at = timezone.now()
            referral.save()

            record_audit_event(
                request=request,
                actor=user,
                facility=referral.source_facility,
                action="COUNTER_REFERRAL_RECORDED",
                entity_type="Referral",
                entity_id=str(referral.id),
                details={"referral_number": referral.referral_number, "final_diagnosis": v["final_diagnosis"]},
            )

        return Response(ReferralReadSerializer(referral).data, status=status.HTTP_201_CREATED)
