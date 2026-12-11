from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import permissions, serializers, status
from rest_framework.response import Response
from rest_framework.views import APIView

from audit.services import record_audit_event
from authentication.models import User, UserRole
from consultations.models import TelehealthMessage, Visit
from patients.models import Patient

TELEHEALTH_STAFF_ROLES = {UserRole.CLINICIAN, UserRole.NURSE_MIDWIFE, UserRole.PHC_ADMIN}


class TelehealthMessageSerializer(serializers.ModelSerializer):
    sender_name = serializers.CharField(source="sender.full_name", read_only=True)
    sender_role = serializers.CharField(source="sender.role", read_only=True)
    mode_label = serializers.CharField(source="get_mode_display", read_only=True)

    class Meta:
        model = TelehealthMessage
        fields = [
            "id",
            "visit",
            "sender_name",
            "sender_role",
            "mode",
            "mode_label",
            "message_text",
            "created_at",
        ]


class TelehealthSessionSerializer(serializers.ModelSerializer):
    patient_name = serializers.CharField(source="patient.full_name", read_only=True)
    patient_number = serializers.CharField(source="patient.patient_number", read_only=True)
    facility_name = serializers.CharField(source="facility.name", read_only=True)
    clinician_name = serializers.SerializerMethodField()
    messages_count = serializers.SerializerMethodField()
    latest_message = serializers.SerializerMethodField()

    class Meta:
        model = Visit
        fields = [
            "id",
            "visit_number",
            "patient",
            "patient_name",
            "patient_number",
            "facility",
            "facility_name",
            "clinician_name",
            "chief_complaint",
            "clinical_assessment",
            "treatment_plan",
            "consultation_started_at",
            "consultation_ended_at",
            "messages_count",
            "latest_message",
        ]

    def get_clinician_name(self, obj: Visit) -> str:
        return obj.attending_staff.full_name if obj.attending_staff else "Assigned PHC Team"

    def get_messages_count(self, obj: Visit) -> int:
        return obj.telehealth_messages.count()

    def get_latest_message(self, obj: Visit) -> str:
        msg = obj.telehealth_messages.order_by("-created_at").first()
        return msg.message_text[:120] if msg else ""


def _generate_telehealth_visit_number() -> str:
    year = timezone.localdate().year
    cnt = Visit.objects.filter(visit_number__startswith=f"TEL-OKN-{year}-").count() + 1
    return f"TEL-OKN-{year}-{cnt:05d}"


class TelehealthSessionListCreateView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user: User = request.user
        if user.role == UserRole.PATIENT:
            patient = Patient.objects.filter(portal_user=user).first()
            if not patient:
                return Response({"results": []})
            qs = Visit.objects.filter(patient=patient, visit_type="telehealth").select_related(
                "patient", "facility", "attending_staff"
            )
        elif user.role in TELEHEALTH_STAFF_ROLES and user.facility_id:
            qs = Visit.objects.filter(facility_id=user.facility_id, visit_type="telehealth").select_related(
                "patient", "facility", "attending_staff"
            )
        elif user.role in {UserRole.LGA_SUPERVISOR, UserRole.SYSTEM_ADMIN}:
            qs = Visit.objects.filter(visit_type="telehealth").select_related(
                "patient", "facility", "attending_staff"
            )
        else:
            return Response({"detail": "Role cannot access telehealth consultations."}, status=status.HTTP_403_FORBIDDEN)

        return Response({"results": TelehealthSessionSerializer(qs[:40], many=True).data})

    def post(self, request):
        user: User = request.user
        complaint = str(request.data.get("chief_complaint", "")).strip()
        if not complaint:
            return Response({"detail": "chief_complaint is required."}, status=status.HTTP_400_BAD_REQUEST)

        if user.role == UserRole.PATIENT:
            patient = Patient.objects.filter(portal_user=user).select_related("primary_facility").first()
            if not patient:
                return Response({"detail": "No linked patient profile found."}, status=status.HTTP_400_BAD_REQUEST)
            facility = patient.primary_facility
            attending = (
                User.objects.filter(facility=facility, role__in=[UserRole.CLINICIAN, UserRole.NURSE_MIDWIFE], is_active=True)
                .order_by("role")
                .first()
                or user
            )
        elif user.role in {UserRole.CLINICIAN, UserRole.NURSE_MIDWIFE} and user.facility_id:
            patient_id = str(request.data.get("patient_id", "")).strip()
            patient = get_object_or_404(Patient, id=patient_id, primary_facility_id=user.facility_id)
            facility = user.facility
            attending = user
        else:
            return Response({"detail": "Only patients, clinicians, or nurses can initiate telehealth consultations."}, status=status.HTTP_403_FORBIDDEN)

        if not facility.has_telehealth:
            return Response({"detail": "Telehealth is disabled at this PHC facility."}, status=status.HTTP_400_BAD_REQUEST)

        visit = Visit.objects.create(
            visit_number=_generate_telehealth_visit_number(),
            patient=patient,
            facility=facility,
            attending_staff=attending,
            visit_type="telehealth",
            chief_complaint=complaint,
        )

        initial_msg = str(request.data.get("initial_message", "")).strip()
        if initial_msg:
            TelehealthMessage.objects.create(
                visit=visit,
                sender=user,
                mode=str(request.data.get("mode", "text")) or "text",
                message_text=initial_msg,
            )

        record_audit_event(
            actor=user,
            action="TELEHEALTH_SESSION_STARTED",
            entity_type="Visit",
            entity_id=str(visit.id),
            request=request,
            details={"visit_number": visit.visit_number, "patient_number": patient.patient_number},
        )
        return Response(TelehealthSessionSerializer(visit).data, status=status.HTTP_201_CREATED)


class TelehealthMessageListCreateView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def _get_authorized_visit(self, user: User, visit_id) -> Visit | None:
        visit = get_object_or_404(Visit.objects.select_related("patient", "facility"), id=visit_id, visit_type="telehealth")
        if user.role == UserRole.PATIENT:
            return visit if visit.patient.portal_user_id == user.id else None
        if user.role in TELEHEALTH_STAFF_ROLES and user.facility_id == visit.facility_id:
            return visit
        return None

    def get(self, request, visit_id):
        visit = self._get_authorized_visit(request.user, visit_id)
        if not visit:
            return Response({"detail": "Not authorised to view this telehealth thread."}, status=status.HTTP_403_FORBIDDEN)
        msgs = visit.telehealth_messages.select_related("sender").all()
        return Response(
            {
                "session": TelehealthSessionSerializer(visit).data,
                "messages": TelehealthMessageSerializer(msgs, many=True).data,
            }
        )

    def post(self, request, visit_id):
        visit = self._get_authorized_visit(request.user, visit_id)
        if not visit:
            return Response({"detail": "Not authorised to post to this telehealth thread."}, status=status.HTTP_403_FORBIDDEN)

        text = str(request.data.get("message_text", "")).strip()
        if not text:
            return Response({"detail": "message_text is required."}, status=status.HTTP_400_BAD_REQUEST)

        mode = str(request.data.get("mode", "text")).strip()
        if mode not in {"text", "audio_note", "video_summary"}:
            mode = "text"

        msg = TelehealthMessage.objects.create(
            visit=visit,
            sender=request.user,
            mode=mode,
            message_text=text,
        )

        if request.data.get("mark_completed") and request.user.role in {UserRole.CLINICIAN, UserRole.NURSE_MIDWIFE}:
            visit.consultation_ended_at = timezone.now()
            visit.treatment_plan = str(request.data.get("treatment_plan", "")).strip() or visit.treatment_plan
            visit.save()

        return Response(TelehealthMessageSerializer(msg).data, status=status.HTTP_201_CREATED)
