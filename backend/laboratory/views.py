from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import permissions, status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from audit.services import record_audit_event
from authentication.models import User, UserRole
from authentication.permissions import HasRolePermission
from facilities.models import Facility
from notifications.models import Notification
from patients.models import Patient
from recommendations.models import FollowUpTask
from .models import LabRequest, LabResult
from .serializers import (
    LabRequestCreateSerializer,
    LabRequestReadSerializer,
    LabResultCreateSerializer,
    LabStatusUpdateSerializer,
)


def _resolve_facility(user: User, patient: Patient | None = None) -> Facility:
    if user.facility:
        return user.facility
    if patient and patient.primary_facility:
        return patient.primary_facility
    return Facility.objects.filter(is_active=True, is_referral_destination=False).first()


class LabRequestListAndCreateView(APIView):
    """
    GET / POST /api/v1/laboratory/requests/
    Facility capability-gated: if `facility.has_laboratory` is False, automatically routes
    the order as an External Laboratory Referral (`referred_external`).
    """

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user: User = request.user
        if not (
            user.has_role_permission("lab:read")
            or user.has_role_permission("lab:process")
            or user.role in (UserRole.PHC_ADMIN, UserRole.LGA_SUPERVISOR, UserRole.SYSTEM_ADMIN)
        ):
            raise PermissionDenied("Your role is not permitted to view laboratory requests.")

        qs = LabRequest.objects.select_related(
            "patient", "facility", "requested_by", "result", "result__recorded_by"
        ).all()
        if user.facility_id and user.role not in (UserRole.SYSTEM_ADMIN, UserRole.LGA_SUPERVISOR):
            qs = qs.filter(facility_id=user.facility_id)

        if user.role in (UserRole.LGA_SUPERVISOR, UserRole.SYSTEM_ADMIN):
            return Response(
                {
                    "deidentified_mode": True,
                    "pending_count": qs.filter(status__in=["requested", "sample_collected", "in_progress"]).count(),
                    "completed_count": qs.filter(status="completed").count(),
                    "abnormal_count": LabResult.objects.filter(is_abnormal=True).count(),
                    "results": [],
                }
            )

        status_filter = request.query_params.get("status", "").strip()
        if status_filter:
            qs = qs.filter(status=status_filter)

        items = qs[:60]
        return Response(
            {
                "deidentified_mode": False,
                "pending_count": qs.filter(status__in=["requested", "sample_collected", "in_progress"]).count(),
                "abnormal_count": qs.filter(result__is_abnormal=True).count(),
                "results": LabRequestReadSerializer(items, many=True).data,
            }
        )

    def post(self, request):
        user: User = request.user
        if not (user.has_role_permission("lab:request") or user.role == UserRole.NURSE_MIDWIFE):
            raise PermissionDenied("Only Clinicians and Nurses/Midwives can request diagnostic laboratory tests.")

        serializer = LabRequestCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        v = serializer.validated_data

        patient = get_object_or_404(Patient.objects.select_related("primary_facility"), pk=v["patient_id"], is_active=True)
        facility = _resolve_facility(user, patient)

        has_lab = bool(facility.has_laboratory)
        initial_status = "requested" if has_lab else "referred_external"
        ext_lab = (
            ""
            if has_lab
            else (v.get("external_lab_facility", "").strip() or "Reference Hospital, Okene (External Laboratory)")
        )

        lab_req = LabRequest.objects.create(
            patient=patient,
            facility=facility,
            requested_by=user,
            test_code=v["test_code"].strip(),
            test_name=v["test_name"].strip(),
            priority=v["priority"],
            status=initial_status,
            external_lab_facility=ext_lab,
            clinical_indication=v.get("clinical_indication", "").strip(),
        )
        record_audit_event(
            request=request,
            actor=user,
            facility=facility,
            action="LAB_TEST_REQUESTED",
            entity_type="LabRequest",
            entity_id=str(lab_req.id),
            details={"test_code": lab_req.test_code, "status": initial_status},
        )
        return Response(LabRequestReadSerializer(lab_req).data, status=status.HTTP_201_CREATED)


class LabStatusUpdateView(APIView):
    permission_classes = [HasRolePermission]
    required_permission = "lab:process"

    def post(self, request, pk):
        lab_req = get_object_or_404(LabRequest.objects.select_related("facility"), pk=pk)
        if request.user.facility_id and lab_req.facility_id != request.user.facility_id:
            raise PermissionDenied("Facility access boundary: lab request belongs to another Okene PHC.")

        serializer = LabStatusUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        lab_req.status = serializer.validated_data["status"]
        lab_req.save(update_fields=["status"])
        return Response(LabRequestReadSerializer(lab_req).data)


class LabResultRecordView(APIView):
    """
    POST /api/v1/laboratory/requests/<uuid:pk>/result/
    Records diagnostic test results, notifies the ordering clinician, and creates an urgent
    follow-up task if `is_abnormal = True` (HOD Section 4.7 v–vi).
    """

    permission_classes = [HasRolePermission]
    required_permission = "lab:process"

    def post(self, request, pk):
        user: User = request.user
        lab_req = get_object_or_404(
            LabRequest.objects.select_related("patient", "facility", "requested_by"), pk=pk
        )
        if user.facility_id and lab_req.facility_id != user.facility_id:
            raise PermissionDenied("Facility access boundary: lab request belongs to another Okene PHC.")
        if hasattr(lab_req, "result"):
            raise ValidationError({"detail": "A diagnostic result has already been recorded for this request."})

        serializer = LabResultCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        v = serializer.validated_data

        with transaction.atomic():
            LabResult.objects.create(
                lab_request=lab_req,
                recorded_by=user,
                result_value=v["result_value"].strip(),
                unit=v.get("unit", "").strip(),
                reference_range=v.get("reference_range", "").strip(),
                is_abnormal=bool(v["is_abnormal"]),
                interpretation_notes=v.get("interpretation_notes", "").strip(),
            )
            lab_req.status = "completed"
            lab_req.save(update_fields=["status"])

            Notification.objects.create(
                patient=lab_req.patient,
                recipient_user=lab_req.requested_by,
                channel="in_app",
                language="en",
                notification_type="LAB_RESULT_AVAILABLE",
                subject=f"{'ABNORMAL ' if v['is_abnormal'] else ''}Lab Result: {lab_req.test_name}",
                message=(
                    f"{lab_req.test_name} result for {lab_req.patient.full_name} ({lab_req.patient.patient_number}): "
                    f"{v['result_value']} {v.get('unit', '')}."
                ),
                delivery_status="sent",
                sent_at=timezone.now(),
            )

            if v["is_abnormal"]:
                FollowUpTask.objects.create(
                    patient=lab_req.patient,
                    facility=lab_req.facility,
                    assigned_to=lab_req.requested_by,
                    task_type="abnormal_lab_followup",
                    priority="high",
                    reason=(
                        f"Abnormal {lab_req.test_name} result ({v['result_value']} {v.get('unit', '')}; "
                        f"Ref: {v.get('reference_range', 'N/A')}). Clinical review required."
                    ),
                    due_date=timezone.localdate(),
                )

            record_audit_event(
                request=request,
                actor=user,
                facility=lab_req.facility,
                action="LAB_RESULT_RECORDED",
                entity_type="LabRequest",
                entity_id=str(lab_req.id),
                details={"test_code": lab_req.test_code, "is_abnormal": bool(v["is_abnormal"])},
            )

        return Response(LabRequestReadSerializer(lab_req).data, status=status.HTTP_201_CREATED)
