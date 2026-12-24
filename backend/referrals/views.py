from django.db import transaction
from django.db.models import Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import permissions, status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from audit.services import record_audit_event
from authentication.models import User, UserRole
from facilities.models import Facility
from notifications.services import dispatch_event_notification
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
    fac = user.resolve_operating_facility()
    if fac:
        return fac
    if user.is_lga_wide_scope() and patient and patient.primary_facility:
        return patient.primary_facility
    raise PermissionDenied("No healthcare facility is currently assigned to your account.")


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
        auth_fac_ids = user.get_authorized_facility_ids()
        if auth_fac_ids is not None:
            qs = qs.filter(Q(source_facility_id__in=auth_fac_ids) | Q(destination_facility_id__in=auth_fac_ids))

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
        # Notify receiving facility clinical/admin staff & patient
        dest_staff = User.objects.filter(
            facility=dest_fac,
            role__in=[UserRole.CLINICIAN, UserRole.NURSE_MIDWIFE, UserRole.PHC_ADMIN],
            is_active=True,
        )[:10]
        for staff in dest_staff:
            dispatch_event_notification(
                notification_type="referral_created",
                subject=f"New Inbound Referral {referral.referral_number} ({referral.get_urgency_display()})",
                message=f"Patient {patient.full_name} referred from {source_fac.name}: {referral.provisional_diagnosis}.",
                recipient_user=staff,
                patient=patient,
                action_url="/referrals",
                dedup_key=f"ref:{referral.id}:created:{staff.id}",
            )
        if patient.portal_user:
            dispatch_event_notification(
                notification_type="referral_created",
                subject=f"Referral Issued to {dest_fac.name}",
                message=f"Your clinician at {source_fac.name} issued referral {referral.referral_number} to {dest_fac.name}.",
                recipient_user=patient.portal_user,
                patient=patient,
                action_url="/patient/records",
                dedup_key=f"ref:{referral.id}:patient_created",
            )
        return Response(ReferralReadSerializer(referral).data, status=status.HTTP_201_CREATED)


class ReferralStatusUpdateView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        user: User = request.user
        if user.role not in (UserRole.CLINICIAN, UserRole.NURSE_MIDWIFE, UserRole.PHC_ADMIN, UserRole.RECORDS_OFFICER):
            raise PermissionDenied("Your role cannot update referral attendance status.")

        referral = get_object_or_404(
            Referral.objects.select_related("patient", "source_facility", "destination_facility", "referred_by"), pk=pk
        )
        if user.facility_id and user.role != UserRole.SYSTEM_ADMIN:
            if user.facility_id not in (referral.source_facility_id, referral.destination_facility_id):
                raise PermissionDenied("Facility access boundary: you cannot update another facility's referral.")

        serializer = ReferralStatusSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        new_status = serializer.validated_data["status"]
        rejection_reason = serializer.validated_data.get("rejection_reason", "").strip()

        if new_status == "rejected" and not rejection_reason:
            raise ValidationError({"rejection_reason": "Please provide a reason when rejecting a referral."})

        now = timezone.now()
        referral.status = new_status
        if new_status == "accepted" and not referral.accepted_at:
            referral.accepted_at = now
        elif new_status == "rejected":
            referral.rejection_reason = rejection_reason
        elif new_status == "patient_attended" and not referral.attended_at:
            referral.attended_at = now
        elif new_status == "closed" and not referral.closed_at:
            referral.closed_at = now
        referral.save()

        if new_status in ("accepted", "rejected", "acknowledged", "patient_attended", "treatment_completed", "closed"):
            dispatch_event_notification(
                notification_type=f"referral_{new_status}",
                subject=f"Referral {referral.referral_number} — {referral.get_status_display()}",
                message=(
                    f"Referral for {referral.patient.full_name} to {referral.destination_facility.name} "
                    f"is now '{referral.get_status_display()}'."
                    + (f" Reason: {rejection_reason}" if rejection_reason else "")
                ),
                recipient_user=referral.referred_by,
                patient=referral.patient,
                action_url="/referrals",
                dedup_key=f"ref:{referral.id}:{new_status}",
            )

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
        if user.facility_id and user.role != UserRole.SYSTEM_ADMIN:
            if user.facility_id not in (referral.source_facility_id, referral.destination_facility_id):
                raise PermissionDenied("Facility access boundary: you cannot record a counter-referral for another facility.")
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
            dispatch_event_notification(
                notification_type="referral_completed",
                subject=f"Counter-Referral Received for {referral.referral_number}",
                message=(
                    f"{referral.destination_facility.name} recorded counter-referral for "
                    f"{referral.patient.full_name} ({v['final_diagnosis']}). Follow-up plan: {v['phc_follow_up_plan']}"
                ),
                recipient_user=referral.referred_by,
                patient=referral.patient,
                action_url="/referrals",
                dedup_key=f"ref:{referral.id}:counter_referral",
            )

        return Response(ReferralReadSerializer(referral).data, status=status.HTTP_201_CREATED)
