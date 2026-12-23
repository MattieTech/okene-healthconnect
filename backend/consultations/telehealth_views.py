from datetime import timedelta
import os
from pathlib import Path

from django.db import IntegrityError
from django.db.models import Q
from django.http import FileResponse, HttpResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import permissions, serializers, status
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from audit.services import record_audit_event
from authentication.models import User, UserRole
from consultations.models import TelehealthCallSession, TelehealthMessage, Visit
from notifications.services import dispatch_event_notification
from patients.models import Patient

TELEHEALTH_STAFF_ROLES = {UserRole.CLINICIAN, UserRole.NURSE_MIDWIFE, UserRole.PHC_ADMIN}
ONLINE_WINDOW_SECONDS = 60
MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024  # 10 MB

ALLOWED_AUDIO_EXTENSIONS = {".webm", ".ogg", ".mp3", ".m4a", ".wav", ".mp4", ".aac", ".3gp"}
ALLOWED_IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".gif", ".heic", ".heif"}
ALLOWED_DOC_EXTENSIONS = {".pdf", ".txt", ".csv", ".doc", ".docx"}
ALLOWED_EXTENSIONS = ALLOWED_AUDIO_EXTENSIONS | ALLOWED_IMAGE_EXTENSIONS | ALLOWED_DOC_EXTENSIONS

ALLOWED_MIME_PREFIXES = ("audio/", "image/", "video/webm", "video/mp4")
ALLOWED_EXACT_MIMES = {
    "application/pdf",
    "application/x-pdf",
    "text/plain",
    "text/csv",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/octet-stream",
}


def compute_user_presence(target_user: User | None) -> dict:
    """Compute genuine online/offline/last-seen status from `last_active_at`."""
    if not target_user or not target_user.is_active:
        return {
            "is_online": False,
            "last_active_at": None,
            "status_text": "Offline",
        }
    last = target_user.last_active_at
    if not last:
        return {
            "is_online": False,
            "last_active_at": None,
            "status_text": "Offline",
        }
    now = timezone.now()
    delta_secs = max(0, int((now - last).total_seconds()))
    if delta_secs <= ONLINE_WINDOW_SECONDS:
        return {
            "is_online": True,
            "last_active_at": last.isoformat(),
            "status_text": "Online",
        }
    if delta_secs < 120:
        label = "Last seen recently"
    elif delta_secs < 3600:
        mins = delta_secs // 60
        label = f"Last seen {mins} minute{'s' if mins != 1 else ''} ago"
    elif delta_secs < 86400:
        hrs = delta_secs // 3600
        label = f"Last seen {hrs} hour{'s' if hrs != 1 else ''} ago"
    else:
        days = delta_secs // 86400
        label = f"Last seen {days} day{'s' if days != 1 else ''} ago"
    return {
        "is_online": False,
        "last_active_at": last.isoformat(),
        "status_text": label,
    }


def _get_peer_user(visit: Visit, viewer: User) -> User | None:
    if viewer.role == UserRole.PATIENT:
        return visit.attending_staff
    return visit.patient.portal_user


def _get_authorized_visit(user: User, visit_id) -> Visit | None:
    visit = get_object_or_404(
        Visit.objects.select_related("patient", "patient__portal_user", "facility", "attending_staff"),
        id=visit_id,
        visit_type="telehealth",
    )
    if user.role == UserRole.PATIENT:
        return visit if visit.patient.portal_user_id == user.id else None
    if user.role in TELEHEALTH_STAFF_ROLES and user.facility_id == visit.facility_id:
        return visit
    if user.role in {UserRole.LGA_SUPERVISOR, UserRole.SYSTEM_ADMIN}:
        return visit
    return None


class TelehealthMessageSerializer(serializers.ModelSerializer):
    sender_id = serializers.UUIDField(source="sender.id", read_only=True)
    sender_name = serializers.CharField(source="sender.full_name", read_only=True)
    sender_role = serializers.CharField(source="sender.role", read_only=True)
    mode_label = serializers.CharField(source="get_mode_display", read_only=True)
    attachment_url = serializers.SerializerMethodField()

    class Meta:
        model = TelehealthMessage
        fields = [
            "id",
            "visit",
            "sender_id",
            "sender_name",
            "sender_role",
            "mode",
            "mode_label",
            "message_text",
            "client_message_id",
            "attachment_name",
            "attachment_mime",
            "attachment_size",
            "attachment_url",
            "audio_duration_seconds",
            "delivered_at",
            "read_at",
            "created_at",
        ]

    def get_attachment_url(self, obj: TelehealthMessage) -> str | None:
        if not obj.attachment_bytes and not obj.attachment_file:
            return None
        return f"/api/v1/consultations/telehealth/{obj.visit_id}/attachments/{obj.id}/"


class TelehealthCallSerializer(serializers.ModelSerializer):
    caller_id = serializers.UUIDField(source="caller.id", read_only=True)
    caller_name = serializers.CharField(source="caller.full_name", read_only=True)
    caller_role = serializers.CharField(source="caller.role", read_only=True)
    callee_id = serializers.UUIDField(source="callee.id", read_only=True, default=None)
    visit_number = serializers.CharField(source="visit.visit_number", read_only=True)
    facility_name = serializers.CharField(source="visit.facility.name", read_only=True)

    class Meta:
        model = TelehealthCallSession
        fields = [
            "id",
            "visit",
            "visit_number",
            "facility_name",
            "caller_id",
            "caller_name",
            "caller_role",
            "callee_id",
            "call_type",
            "status",
            "offer_sdp",
            "answer_sdp",
            "caller_ice_candidates",
            "callee_ice_candidates",
            "started_at",
            "answered_at",
            "ended_at",
        ]


class TelehealthSessionSerializer(serializers.ModelSerializer):
    patient_name = serializers.CharField(source="patient.full_name", read_only=True)
    patient_number = serializers.CharField(source="patient.patient_number", read_only=True)
    facility_name = serializers.CharField(source="facility.name", read_only=True)
    clinician_id = serializers.UUIDField(source="attending_staff.id", read_only=True)
    clinician_name = serializers.SerializerMethodField()
    messages_count = serializers.SerializerMethodField()
    unread_count = serializers.SerializerMethodField()
    latest_message = serializers.SerializerMethodField()
    latest_message_at = serializers.SerializerMethodField()
    peer_presence = serializers.SerializerMethodField()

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
            "clinician_id",
            "clinician_name",
            "chief_complaint",
            "clinical_assessment",
            "treatment_plan",
            "consultation_started_at",
            "consultation_ended_at",
            "messages_count",
            "unread_count",
            "latest_message",
            "latest_message_at",
            "peer_presence",
        ]

    def get_clinician_name(self, obj: Visit) -> str:
        return obj.attending_staff.full_name if obj.attending_staff else "Assigned PHC Team"

    def get_messages_count(self, obj: Visit) -> int:
        return obj.telehealth_messages.count()

    def get_unread_count(self, obj: Visit) -> int:
        request = self.context.get("request")
        if not request or not request.user or not request.user.is_authenticated:
            return 0
        return obj.telehealth_messages.filter(read_at__isnull=True).exclude(sender_id=request.user.id).count()

    def get_latest_message(self, obj: Visit) -> str:
        msg = obj.telehealth_messages.order_by("-created_at").first()
        if not msg:
            return ""
        if msg.mode == "audio_note" and not msg.message_text:
            return "Voice note"
        if msg.mode == "attachment" and not msg.message_text:
            return f"Attachment: {msg.attachment_name or 'File'}"
        return msg.message_text[:120]

    def get_latest_message_at(self, obj: Visit) -> str:
        msg = obj.telehealth_messages.order_by("-created_at").first()
        return msg.created_at.isoformat() if msg else obj.consultation_started_at.isoformat()

    def get_peer_presence(self, obj: Visit) -> dict:
        request = self.context.get("request")
        if not request or not request.user or not request.user.is_authenticated:
            return {"is_online": False, "last_active_at": None, "status_text": "Offline"}
        peer = _get_peer_user(obj, request.user)
        return compute_user_presence(peer)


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
                "patient", "patient__portal_user", "facility", "attending_staff"
            )
        elif user.role in TELEHEALTH_STAFF_ROLES and user.facility_id:
            qs = Visit.objects.filter(facility_id=user.facility_id, visit_type="telehealth").select_related(
                "patient", "patient__portal_user", "facility", "attending_staff"
            )
        elif user.role in {UserRole.LGA_SUPERVISOR, UserRole.SYSTEM_ADMIN}:
            qs = Visit.objects.filter(visit_type="telehealth").select_related(
                "patient", "patient__portal_user", "facility", "attending_staff"
            )
        else:
            return Response({"detail": "Role cannot access telehealth consultations."}, status=status.HTTP_403_FORBIDDEN)

        return Response({"results": TelehealthSessionSerializer(qs[:40], many=True, context={"request": request}).data})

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
            return Response(
                {"detail": "Only patients, clinicians, or nurses can initiate telehealth consultations."},
                status=status.HTTP_403_FORBIDDEN,
            )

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
        return Response(TelehealthSessionSerializer(visit, context={"request": request}).data, status=status.HTTP_201_CREATED)


class TelehealthMessageListCreateView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def get(self, request, visit_id):
        visit = _get_authorized_visit(request.user, visit_id)
        if not visit:
            return Response({"detail": "Not authorised to view this telehealth thread."}, status=status.HTTP_403_FORBIDDEN)

        now = timezone.now()
        # Mark peer messages as delivered (and read unless mark_read=0)
        mark_read = request.query_params.get("mark_read", "1") != "0"
        unread_qs = visit.telehealth_messages.exclude(sender_id=request.user.id)
        unread_qs.filter(delivered_at__isnull=True).update(delivered_at=now)
        if mark_read:
            unread_qs.filter(read_at__isnull=True).update(read_at=now)

        # Expire stale ringing calls older than 60s
        visit.telehealth_calls.filter(
            status="ringing", started_at__lt=now - timedelta(seconds=60)
        ).update(status="missed", ended_at=now)

        active_call = (
            visit.telehealth_calls.filter(status__in=["ringing", "active"]).select_related("caller", "callee").first()
        )
        msgs = visit.telehealth_messages.select_related("sender").all()
        peer = _get_peer_user(visit, request.user)

        return Response(
            {
                "session": TelehealthSessionSerializer(visit, context={"request": request}).data,
                "messages": TelehealthMessageSerializer(msgs, many=True).data,
                "peer_presence": compute_user_presence(peer),
                "active_call": TelehealthCallSerializer(active_call).data if active_call else None,
            }
        )

    def post(self, request, visit_id):
        visit = _get_authorized_visit(request.user, visit_id)
        if not visit:
            return Response({"detail": "Not authorised to post to this telehealth thread."}, status=status.HTTP_403_FORBIDDEN)

        if request.user.role in {UserRole.LGA_SUPERVISOR, UserRole.SYSTEM_ADMIN}:
            return Response({"detail": "Read-only role cannot send consultation messages."}, status=status.HTTP_403_FORBIDDEN)

        client_message_id = str(request.data.get("client_message_id", "")).strip() or None
        if client_message_id:
            existing = visit.telehealth_messages.filter(client_message_id=client_message_id).select_related("sender").first()
            if existing:
                return Response(TelehealthMessageSerializer(existing).data, status=status.HTTP_200_OK)

        uploaded_file = request.FILES.get("attachment")
        text = str(request.data.get("message_text", "")).strip()
        mode = str(request.data.get("mode", "text")).strip()
        if mode not in {"text", "audio_note", "attachment", "video_summary", "call_log"}:
            mode = "text"

        if not text and not uploaded_file:
            return Response({"detail": "Either message_text or an attachment file is required."}, status=status.HTTP_400_BAD_REQUEST)

        attachment_name = ""
        attachment_mime = ""
        attachment_size = None
        attachment_bytes = None
        if uploaded_file:
            if uploaded_file.size > MAX_ATTACHMENT_BYTES:
                return Response(
                    {"detail": "File exceeds the 10 MB maximum upload limit."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            ext = Path(uploaded_file.name or "").suffix.lower()
            content_type = (uploaded_file.content_type or "application/octet-stream").split(";")[0].strip().lower()
            if ext not in ALLOWED_EXTENSIONS:
                return Response(
                    {"detail": f"Unsupported file type '{ext or 'unknown'}'. Allowed: images, audio notes, PDF, DOC/DOCX, TXT, CSV."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            if not (content_type.startswith(ALLOWED_MIME_PREFIXES) or content_type in ALLOWED_EXACT_MIMES):
                return Response(
                    {"detail": "Unsupported file MIME type."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            attachment_name = os.path.basename(uploaded_file.name or "attachment")[:255]
            attachment_mime = content_type[:120]
            attachment_size = uploaded_file.size
            attachment_bytes = uploaded_file.read()
            if mode == "text":
                mode = "audio_note" if ext in ALLOWED_AUDIO_EXTENSIONS and content_type.startswith("audio/") else "attachment"

        raw_duration = request.data.get("audio_duration_seconds")
        audio_duration = None
        if raw_duration is not None and str(raw_duration).strip().isdigit():
            audio_duration = min(3600, int(str(raw_duration).strip()))

        peer = _get_peer_user(visit, request.user)
        peer_online = compute_user_presence(peer)["is_online"]

        try:
            msg = TelehealthMessage.objects.create(
                visit=visit,
                sender=request.user,
                mode=mode,
                message_text=text,
                client_message_id=client_message_id,
                attachment_bytes=attachment_bytes,
                attachment_name=attachment_name,
                attachment_mime=attachment_mime,
                attachment_size=attachment_size,
                audio_duration_seconds=audio_duration,
                delivered_at=timezone.now() if peer_online else None,
            )
        except IntegrityError:
            if client_message_id:
                existing = visit.telehealth_messages.filter(client_message_id=client_message_id).select_related("sender").first()
                if existing:
                    return Response(TelehealthMessageSerializer(existing).data, status=status.HTTP_200_OK)
            raise

        mark_completed = request.data.get("mark_completed") in (True, "true", "True", "1", "on")
        if mark_completed and request.user.role in {UserRole.CLINICIAN, UserRole.NURSE_MIDWIFE}:
            visit.consultation_ended_at = timezone.now()
            visit.treatment_plan = str(request.data.get("treatment_plan", "")).strip() or visit.treatment_plan
            visit.save(update_fields=["consultation_ended_at", "treatment_plan", "updated_at"])

        if peer and peer.id != request.user.id:
            preview = text[:160] if text else (
                f"Voice note ({audio_duration or 0}s)" if mode == "audio_note" else f"Attachment: {attachment_name}"
            )
            dispatch_event_notification(
                notification_type="new_message",
                subject=f"New message from {request.user.full_name}",
                message=preview,
                recipient_user=peer,
                patient=visit.patient,
                action_url=f"/telehealth?session={visit.id}",
                dedup_key=f"msg:{msg.id}",
            )

        return Response(TelehealthMessageSerializer(msg).data, status=status.HTTP_201_CREATED)


class TelehealthAttachmentDownloadView(APIView):
    """Authorized participant-only file/voice-note download & inline playback."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, visit_id, message_id):
        visit = _get_authorized_visit(request.user, visit_id)
        if not visit:
            return Response({"detail": "Not authorised to access this attachment."}, status=status.HTTP_403_FORBIDDEN)

        msg = get_object_or_404(TelehealthMessage, id=message_id, visit=visit)
        if not msg.attachment_bytes and not msg.attachment_file:
            return Response({"detail": "Attachment not found."}, status=status.HTTP_404_NOT_FOUND)

        as_download = request.query_params.get("download") == "1"
        content_type = (msg.attachment_mime or "application/octet-stream").split(";")[0].strip().lower()
        safe_inline_types = {
            "image/png",
            "image/jpeg",
            "image/webp",
            "image/gif",
            "application/pdf",
        }
        allow_inline = (
            content_type in safe_inline_types
            or content_type.startswith("audio/")
            or content_type.startswith("video/")
        )
        filename = (msg.attachment_name or "attachment").replace('"', "").replace("\r", "").replace("\n", "").replace("\\", "_")
        force_attachment = as_download or not allow_inline
        disp_type = "attachment" if force_attachment else "inline"

        if msg.attachment_bytes:
            resp = HttpResponse(bytes(msg.attachment_bytes), content_type=content_type)
            resp["Content-Disposition"] = f'{disp_type}; filename="{filename}"'
        else:
            resp = FileResponse(
                msg.attachment_file.open("rb"),
                content_type=content_type,
                as_attachment=force_attachment,
                filename=filename,
            )
        resp["X-Content-Type-Options"] = "nosniff"
        resp["Cache-Control"] = "private, max-age=300"
        return resp


class TelehealthCallListCreateView(APIView):
    """Initiate a WebRTC voice or video call on a telehealth session."""

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, visit_id):
        visit = _get_authorized_visit(request.user, visit_id)
        if not visit:
            return Response({"detail": "Not authorised for this telehealth thread."}, status=status.HTTP_403_FORBIDDEN)
        if request.user.role in {UserRole.LGA_SUPERVISOR, UserRole.SYSTEM_ADMIN}:
            return Response({"detail": "Read-only role cannot initiate calls."}, status=status.HTTP_403_FORBIDDEN)

        call_type = str(request.data.get("call_type", "audio")).strip()
        if call_type not in {"audio", "video"}:
            call_type = "audio"
        offer_sdp = str(request.data.get("offer_sdp", "")).strip()
        if not offer_sdp:
            return Response({"detail": "offer_sdp is required to initiate a WebRTC call."}, status=status.HTTP_400_BAD_REQUEST)

        now = timezone.now()
        callee = _get_peer_user(visit, request.user)
        if callee and callee.id != request.user.id:
            busy = (
                TelehealthCallSession.objects.filter(status__in=["ringing", "active"])
                .filter(Q(caller=callee) | Q(callee=callee))
                .exclude(visit=visit)
                .exists()
            )
            if busy:
                return Response(
                    {"detail": "The recipient is currently on another call. Please try again shortly."},
                    status=status.HTTP_409_CONFLICT,
                )

        visit.telehealth_calls.filter(status__in=["ringing", "active"]).update(status="ended", ended_at=now)

        call = TelehealthCallSession.objects.create(
            visit=visit,
            caller=request.user,
            callee=callee if callee and callee.id != request.user.id else None,
            call_type=call_type,
            status="ringing",
            offer_sdp=offer_sdp,
        )
        if callee and callee.id != request.user.id:
            label = "Video call" if call_type == "video" else "Voice call"
            dispatch_event_notification(
                notification_type="incoming_call",
                subject=f"Incoming {label} from {request.user.full_name}",
                message=f"{request.user.full_name} is calling you on Okene HealthConnect Telehealth.",
                recipient_user=callee,
                patient=visit.patient,
                action_url=f"/telehealth?session={visit.id}",
                dedup_key=f"call:{call.id}",
            )
        record_audit_event(
            actor=request.user,
            action="TELEHEALTH_CALL_INITIATED",
            entity_type="TelehealthCallSession",
            entity_id=str(call.id),
            request=request,
            details={"visit_id": str(visit.id), "call_type": call_type},
        )
        return Response(TelehealthCallSerializer(call).data, status=status.HTTP_201_CREATED)


class TelehealthCallDetailSignalView(APIView):
    """GET call state or POST signaling actions (`answer`, `ice`, `reject`, `end`, `missed`)."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, visit_id, call_id):
        visit = _get_authorized_visit(request.user, visit_id)
        if not visit:
            return Response({"detail": "Not authorised."}, status=status.HTTP_403_FORBIDDEN)
        call = get_object_or_404(TelehealthCallSession.objects.select_related("caller", "callee"), id=call_id, visit=visit)
        return Response(TelehealthCallSerializer(call).data)

    def post(self, request, visit_id, call_id):
        visit = _get_authorized_visit(request.user, visit_id)
        if not visit:
            return Response({"detail": "Not authorised."}, status=status.HTTP_403_FORBIDDEN)
        call = get_object_or_404(TelehealthCallSession.objects.select_related("caller", "callee"), id=call_id, visit=visit)
        action = str(request.data.get("action", "")).strip()
        now = timezone.now()

        if action == "answer":
            answer_sdp = str(request.data.get("answer_sdp", "")).strip()
            if not answer_sdp:
                return Response({"detail": "answer_sdp is required."}, status=status.HTTP_400_BAD_REQUEST)
            call.answer_sdp = answer_sdp
            call.status = "active"
            call.answered_at = now
            if call.callee_id is None and request.user.id != call.caller_id:
                call.callee = request.user
            call.save(update_fields=["answer_sdp", "status", "answered_at", "callee"])
        elif action == "ice":
            candidate = request.data.get("candidate")
            if candidate:
                if request.user.id == call.caller_id:
                    cands = list(call.caller_ice_candidates or [])
                    cands.append(candidate)
                    call.caller_ice_candidates = cands[-60:]
                    call.save(update_fields=["caller_ice_candidates"])
                else:
                    cands = list(call.callee_ice_candidates or [])
                    cands.append(candidate)
                    call.callee_ice_candidates = cands[-60:]
                    call.save(update_fields=["callee_ice_candidates"])
        elif action in {"reject", "end", "missed", "failed", "cancel"}:
            status_map = {
                "reject": "rejected",
                "end": "ended",
                "missed": "missed",
                "failed": "failed",
                "cancel": "missed",
            }
            prev_status = call.status
            call.status = status_map[action]
            call.ended_at = now
            call.save(update_fields=["status", "ended_at"])

            if prev_status in {"ringing", "active"}:
                label = "Video call" if call.call_type == "video" else "Voice call"
                if action == "end" and call.answered_at:
                    secs = max(1, int((now - call.answered_at).total_seconds()))
                    mins, rem = divmod(secs, 60)
                    summary = f"{label} ended ({mins}:{rem:02d})"
                elif action == "cancel":
                    summary = f"{label} cancelled"
                elif action == "reject":
                    summary = f"{label} declined"
                elif action == "missed":
                    summary = f"Missed {label.lower()}"
                else:
                    summary = f"{label} ended"
                TelehealthMessage.objects.create(
                    visit=visit,
                    sender=request.user,
                    mode="call_log",
                    message_text=summary,
                )
        else:
            return Response({"detail": "Unsupported signaling action."}, status=status.HTTP_400_BAD_REQUEST)

        return Response(TelehealthCallSerializer(call).data)


class IncomingCallsAPIView(APIView):
    """GET /api/v1/consultations/telehealth/incoming-calls/ — Global incoming-call polling for any protected page."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user: User = request.user
        now = timezone.now()
        TelehealthCallSession.objects.filter(
            status="ringing", started_at__lt=now - timedelta(seconds=60)
        ).update(status="missed", ended_at=now)

        qs = TelehealthCallSession.objects.filter(status="ringing").exclude(caller=user).select_related(
            "caller", "callee", "visit", "visit__patient", "visit__facility"
        )
        if user.role == UserRole.PATIENT:
            qs = qs.filter(Q(callee=user) | Q(callee__isnull=True, visit__patient__portal_user=user))
        elif user.role in TELEHEALTH_STAFF_ROLES and user.facility_id:
            qs = qs.filter(Q(callee=user) | Q(callee__isnull=True, visit__facility_id=user.facility_id))
        else:
            qs = qs.none()

        return Response({"results": TelehealthCallSerializer(qs[:5], many=True).data})
