import os
from datetime import date
from pathlib import Path
from django.db import transaction
from django.db.models import Q
from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import permissions, status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from audit.services import record_audit_event
from authentication.models import User, UserRole
from facilities.models import Facility, ServiceCatalogue
from patients.models import Patient, PatientContact
from .models import Appointment
from .serializers import (
    AppointmentCreateSerializer,
    AppointmentReadSerializer,
    CancelAppointmentSerializer,
    RescheduleAppointmentSerializer,
    TriageUpdateSerializer,
)
from .services import (
    PRIORITY_RANK,
    compute_queue_stats,
    facility_supports_service,
    find_conflicting_booking,
    mark_missed_appointments,
    ordered_waiting_queue,
    queue_appointment_notification,
    queue_positions,
)

MAX_VOICE_RECORDING_BYTES = 10 * 1024 * 1024  # 10 MB
ALLOWED_VOICE_EXTENSIONS = {".webm", ".ogg", ".mp3", ".m4a", ".wav", ".mp4", ".aac", ".3gp"}
ALLOWED_VOICE_MIME_PREFIXES = ("audio/", "video/webm", "video/mp4")


def _normalize_voice_audio_bytes(raw: bytes, content_type: str) -> tuple[bytes, str]:
    """
    Ensure stored/served audio bytes have a valid container header and accurate MIME type.
    Repairs WebM blobs whose leading 0x1a EBML magic byte was dropped (starts with 0x45 0xdf 0xa3).
    """
    data = bytes(raw)
    mime = (content_type or "").split(";")[0].strip().lower()

    if data.startswith(b"\x45\xdf\xa3"):
        data = b"\x1a" + data
        if not mime or mime == "application/octet-stream":
            mime = "audio/webm"

    if not mime or mime == "application/octet-stream":
        if data.startswith(b"\x1a\x45\xdf\xa3"):
            mime = "audio/webm"
        elif data.startswith(b"OggS"):
            mime = "audio/ogg"
        elif len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WAVE":
            mime = "audio/wav"
        elif len(data) >= 8 and data[4:8] == b"ftyp":
            mime = "audio/mp4"
        elif data.startswith(b"ID3") or data.startswith(b"\xff\xfb") or data.startswith(b"\xff\xf3"):
            mime = "audio/mpeg"
        else:
            mime = "audio/webm"

    if mime == "video/webm":
        mime = "audio/webm"
    elif mime == "video/mp4":
        mime = "audio/mp4"

    return data, mime


def _parse_single_byte_range(range_header: str, total_length: int) -> tuple[int, int] | None:
    """Parse an RFC 7233 single byte range header (e.g. 'bytes=0-1023', 'bytes=0-', 'bytes=-500')."""
    if not range_header or not range_header.strip().lower().startswith("bytes="):
        return None
    spec = range_header.strip()[6:].split(",")[0].strip()
    if "-" not in spec:
        return None
    start_str, end_str = spec.split("-", 1)
    start_str = start_str.strip()
    end_str = end_str.strip()
    try:
        if start_str == "":
            # Suffix range: last N bytes
            suffix = int(end_str)
            if suffix <= 0:
                return None
            start = max(total_length - suffix, 0)
            end = total_length - 1
        else:
            start = int(start_str)
            end = int(end_str) if end_str != "" else total_length - 1
    except ValueError:
        return None

    if start < 0 or start >= total_length or end < start:
        return None
    end = min(end, total_length - 1)
    return start, end


def _parse_date_param(raw: str | None, fallback: date | None = None) -> date | None:
    if not raw or not raw.strip():
        return fallback
    try:
        return date.fromisoformat(raw.strip())
    except ValueError:
        return fallback


def _patient_ids_for_portal_user(user: User) -> list:
    ids = list(Patient.objects.filter(portal_user=user, is_active=True).values_list("id", flat=True))
    dep_ids = list(
        PatientContact.objects.filter(caregiver_user=user, patient__is_active=True).values_list("patient_id", flat=True)
    )
    return list(dict.fromkeys([*ids, *dep_ids]))


def _assert_can_manage_or_owns_appointment(user: User, apt: Appointment) -> None:
    if user.role == UserRole.PATIENT:
        allowed_ids = _patient_ids_for_portal_user(user)
        if apt.patient_id not in allowed_ids:
            raise PermissionDenied("You may only manage appointments for yourself or your linked dependents.")
        return

    if not user.has_role_permission("appointments:manage"):
        raise PermissionDenied("Your role is not authorised to modify appointments or queues.")

    if not user.can_access_facility(apt.facility_id):
        raise PermissionDenied("Facility access boundary: this appointment belongs to another Okene PHC.")


class AppointmentListAndBookView(APIView):
    """
    GET /api/v1/appointments/ — Role-scoped appointment & daily queue listing.
    POST /api/v1/appointments/ — Online patient booking & staff-assisted booking / walk-in check-in.
    """

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user: User = request.user
        today = timezone.localdate()

        if user.role == UserRole.PATIENT:
            pat_ids = _patient_ids_for_portal_user(user)
            qs = (
                Appointment.objects.select_related("patient", "facility", "service", "assigned_clinician")
                .filter(patient_id__in=pat_ids)
                .order_by("-scheduled_date", "queue_number")
            )
            # Compute live queue positions for any facility where the patient is currently checked in today
            pos_map: dict[str, int] = {}
            active_today_facs = {
                a.facility for a in qs if a.scheduled_date == today and a.status in ("checked_in", "triaged")
            }
            for fac in active_today_facs:
                pos_map.update(queue_positions(fac, today))

            data = AppointmentReadSerializer(qs[:40], many=True, context={"queue_positions": pos_map}).data
            return Response({"count": len(data), "results": data})

        if not (
            user.has_role_permission("appointments:manage")
            or user.role in (UserRole.SYSTEM_ADMIN, UserRole.LGA_SUPERVISOR)
        ):
            raise PermissionDenied("Your role does not have permission to view the appointment schedule.")

        target_date = _parse_date_param(request.query_params.get("date"), fallback=today)
        status_filter = request.query_params.get("status", "").strip()
        service_id = request.query_params.get("service", "").strip()
        q = request.query_params.get("q", "").strip()

        req_fac_id = request.query_params.get("facility", "").strip()
        try:
            facility = user.resolve_operating_facility(req_fac_id or None)
        except Exception:
            raise PermissionDenied("You are not assigned to this healthcare facility.")

        if not facility:
            return Response(
                {
                    "date": (target_date or today).isoformat(),
                    "facility": None,
                    "stats": None,
                    "count": 0,
                    "results": [],
                    "detail": "No healthcare facility is currently assigned to your account.",
                }
            )

        qs = Appointment.objects.select_related("patient", "facility", "service", "assigned_clinician").filter(
            facility=facility
        )
        if target_date and request.query_params.get("all_dates") != "1":
            qs = qs.filter(scheduled_date=target_date)
        if status_filter:
            qs = qs.filter(status=status_filter)
        if service_id:
            qs = qs.filter(service_id=service_id)
        if q:
            qs = qs.filter(
                Q(queue_token__icontains=q)
                | Q(patient__patient_number__icontains=q)
                | Q(patient__first_name__icontains=q)
                | Q(patient__last_name__icontains=q)
            )

        items = list(qs[:100])
        items.sort(
            key=lambda a: (
                0 if a.status == "in_consultation" else 1 if a.status in ("checked_in", "triaged") else 2,
                PRIORITY_RANK.get(a.priority_tier, 9),
                a.checked_in_at or a.created_at,
            )
        )

        pos_map = queue_positions(facility, target_date or today) if facility else {}
        stats = compute_queue_stats(facility, target_date or today) if facility else None

        return Response(
            {
                "date": (target_date or today).isoformat(),
                "facility": {
                    "id": str(facility.id),
                    "name": facility.name,
                    "ward": facility.ward,
                }
                if facility
                else None,
                "stats": stats,
                "count": len(items),
                "results": AppointmentReadSerializer(
                    items, many=True, context={"queue_positions": pos_map}
                ).data,
            }
        )

    def post(self, request):
        user: User = request.user
        serializer = AppointmentCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        v = serializer.validated_data

        service = ServiceCatalogue.objects.get(pk=v["service_id"])

        if user.role == UserRole.PATIENT:
            allowed_ids = _patient_ids_for_portal_user(user)
            if not allowed_ids:
                raise ValidationError({"detail": "No linked patient profile was found for your account."})
            target_patient_id = v.get("patient_id") or allowed_ids[0]
            if target_patient_id not in allowed_ids:
                raise PermissionDenied("You can only book appointments for yourself or your linked children.")
            patient = Patient.objects.select_related("primary_facility").get(pk=target_patient_id)
            facility = (
                Facility.objects.get(pk=v["facility_id"])
                if v.get("facility_id")
                else patient.primary_facility
            )
            if not facility:
                raise ValidationError({"facility_id": "Please select a healthcare facility for your appointment."})
            req_channel = v.get("booking_channel")
            booking_channel = req_channel if req_channel in ("patient_portal", "patient_voice") else "patient_portal"
            priority_tier = "vulnerable" if patient.is_vulnerable_priority else "scheduled"
            immediate_checkin = False
        else:
            if not user.has_role_permission("appointments:manage"):
                raise PermissionDenied("Your role is not permitted to book appointments.")
            if not v.get("patient_id"):
                raise ValidationError({"patient_id": "Select a registered patient to book an appointment."})
            patient = Patient.objects.select_related("primary_facility").get(pk=v["patient_id"])
            req_fac_id = v.get("facility_id")
            if req_fac_id:
                if not user.can_access_facility(req_fac_id):
                    raise PermissionDenied("You are not assigned to the selected healthcare facility.")
                facility = Facility.objects.get(pk=req_fac_id)
            else:
                facility = user.resolve_operating_facility()
            if not facility:
                raise ValidationError({"facility_id": "No healthcare facility is assigned to your account."})
            booking_channel = v.get("booking_channel", "staff_assisted")
            priority_tier = v.get("priority_tier", "scheduled")
            # Only clinicians and nurses can directly assign `emergency` triage priority on booking
            if priority_tier == "emergency" and user.role not in (UserRole.CLINICIAN, UserRole.NURSE_MIDWIFE):
                priority_tier = "vulnerable"
            if patient.is_vulnerable_priority and priority_tier in ("scheduled", "walk_in"):
                priority_tier = "vulnerable"
            immediate_checkin = bool(v.get("immediate_checkin", False)) and v["scheduled_date"] == timezone.localdate()

        if facility.is_referral_destination:
            raise ValidationError(
                {"facility_id": "Direct primary appointments cannot be booked at a secondary referral hospital."}
            )

        if not facility_supports_service(facility, service):
            raise ValidationError(
                {
                    "service_id": (
                        f"{facility.name} is not currently configured for {service.name}. "
                        "Select an equipped Okene PHC or create a referral."
                    )
                }
            )

        conflict = find_conflicting_booking(
            patient=patient, service=service, scheduled_date=v["scheduled_date"]
        )
        if conflict:
            raise ValidationError(
                {
                    "detail": (
                        f"{patient.full_name} already has an active {service.name} booking on "
                        f"{v['scheduled_date'].isoformat()} ({conflict.queue_token or conflict.status})."
                    )
                }
            )

        voice_file = request.FILES.get("voice_recording")
        voice_bytes = None
        voice_name = ""
        voice_mime = ""
        voice_size = None
        if voice_file:
            if voice_file.size > MAX_VOICE_RECORDING_BYTES:
                raise ValidationError({"voice_recording": "Voice recording exceeds the 10 MB maximum limit."})
            ext = Path(voice_file.name or "").suffix.lower()
            content_type = (voice_file.content_type or "application/octet-stream").split(";")[0].strip().lower()
            if ext and ext not in ALLOWED_VOICE_EXTENSIONS:
                raise ValidationError({"voice_recording": f"Unsupported audio format '{ext}'."})
            if not (content_type.startswith(ALLOWED_VOICE_MIME_PREFIXES) or (content_type == "application/octet-stream" and ext in ALLOWED_VOICE_EXTENSIONS)):
                raise ValidationError({"voice_recording": "Unsupported voice recording MIME type."})
            voice_name = os.path.basename(voice_file.name or "voice-booking.webm")[:255]
            if hasattr(voice_file, "seek"):
                try:
                    voice_file.seek(0)
                except Exception:
                    pass
            raw_voice_bytes = voice_file.read()
            if not raw_voice_bytes:
                raise ValidationError({"voice_recording": "Voice recording file is empty. Please record again."})
            voice_bytes, normalized_mime = _normalize_voice_audio_bytes(raw_voice_bytes, content_type)
            voice_mime = normalized_mime[:120]
            voice_size = len(voice_bytes)
            if user.role == UserRole.PATIENT and booking_channel == "patient_portal":
                booking_channel = "patient_voice"

        voice_transcript = v.get("voice_transcript", "").strip()
        if not voice_transcript and booking_channel == "patient_voice":
            voice_transcript = v.get("reason", "").strip()
        voice_duration = v.get("voice_duration_seconds")

        with transaction.atomic():
            apt = Appointment(
                patient=patient,
                facility=facility,
                service=service,
                booked_by=user,
                scheduled_date=v["scheduled_date"],
                scheduled_time=v.get("scheduled_time"),
                booking_channel=booking_channel,
                priority_tier=priority_tier,
                reason=v.get("reason", "").strip() or voice_transcript[:500],
                voice_transcript=voice_transcript,
                voice_recording_bytes=voice_bytes,
                voice_recording_name=voice_name,
                voice_recording_mime=voice_mime,
                voice_recording_size=voice_size,
                voice_duration_seconds=voice_duration,
                status="checked_in" if immediate_checkin else "scheduled",
                checked_in_at=timezone.now() if immediate_checkin else None,
            )
            if immediate_checkin or v["scheduled_date"] == timezone.localdate():
                apt.assign_queue_token()
            apt.save()

            queue_appointment_notification(
                appointment=apt,
                event_type="APPOINTMENT_CONFIRMED",
                message_en=(
                    f"Appointment confirmed for {patient.full_name}: {service.name} at {facility.name} "
                    f"on {apt.scheduled_date.isoformat()}"
                    + (f" · Queue Token: {apt.queue_token}." if apt.queue_token else ".")
                ),
                message_ebira=(
                    f"Appointment {patient.full_name} ({service.name}) ni {facility.name} "
                    f"({apt.scheduled_date.isoformat()})"
                    + (f" · Token: {apt.queue_token}." if apt.queue_token else ".")
                ),
            )

            record_audit_event(
                request=request,
                actor=user,
                facility=facility,
                action="APPOINTMENT_BOOKED",
                entity_type="Appointment",
                entity_id=str(apt.id),
                details={
                    "patient_number": patient.patient_number,
                    "service": service.code,
                    "queue_token": apt.queue_token,
                    "immediate_checkin": immediate_checkin,
                    "has_voice_recording": bool(voice_bytes),
                },
            )

        pos_map = queue_positions(facility, apt.scheduled_date) if immediate_checkin else {}
        return Response(
            AppointmentReadSerializer(apt, context={"queue_positions": pos_map}).data,
            status=status.HTTP_201_CREATED,
        )


class PublicAndStaffQueueBoardView(APIView):
    """
    GET /api/v1/appointments/queue-board/
    - `?mode=public_display` (AllowAny): Privacy-preserving waiting room display board showing ONLY
      queue tokens (`ANC-001`, `GOPD-002`), service names, priority badges, and status (`Now Serving` / `Waiting`)
      with zero patient PII (NDPA 2023 compliant).
    - Default mode (Authenticated Staff): Full clinical queue board with waiting times & triage priority.
    """

    permission_classes = [permissions.AllowAny]

    def get(self, request):
        mode = request.query_params.get("mode", "").strip()
        today = _parse_date_param(request.query_params.get("date"), fallback=timezone.localdate()) or timezone.localdate()
        fac_id = request.query_params.get("facility", "").strip()

        facility = None
        if mode == "public_display" or not (request.user and request.user.is_authenticated):
            if fac_id:
                facility = Facility.objects.filter(pk=fac_id, is_active=True).first()
            if not facility:
                facility = Facility.objects.filter(is_active=True, is_referral_destination=False).order_by("name").first()
        else:
            try:
                facility = request.user.resolve_operating_facility(fac_id or None)
            except Exception:
                raise PermissionDenied("You are not assigned to this healthcare facility.")
        if not facility:
            return Response({"facility": None, "now_serving": [], "waiting_queue": [], "stats": None})

        in_consult = list(
            Appointment.objects.select_related("patient", "service", "assigned_clinician")
            .filter(facility=facility, scheduled_date=today, status="in_consultation")
            .order_by("consultation_started_at")
        )
        waiting = ordered_waiting_queue(facility, today)
        stats = compute_queue_stats(facility, today)

        if mode == "public_display" or not (request.user and request.user.is_authenticated):
            return Response(
                {
                    "mode": "public_display",
                    "date": today.isoformat(),
                    "facility": {"id": str(facility.id), "name": facility.name, "ward": facility.ward},
                    "stats": {
                        "waiting": stats["waiting"],
                        "in_consultation": stats["in_consultation"],
                        "average_wait_minutes": stats["average_wait_minutes"],
                    },
                    "now_serving": [
                        {
                            "queue_token": a.queue_token or "IN-ROOM",
                            "service_name": a.service.name,
                            "priority_tier": a.priority_tier,
                        }
                        for a in in_consult
                    ],
                    "waiting_queue": [
                        {
                            "position": idx + 1,
                            "queue_token": a.queue_token or f"#{idx + 1}",
                            "service_name": a.service.name,
                            "priority_tier": a.priority_tier,
                            "status": a.status,
                        }
                        for idx, a in enumerate(waiting)
                    ],
                }
            )

        if not (
            request.user.has_role_permission("appointments:manage")
            or request.user.role in (UserRole.SYSTEM_ADMIN, UserRole.LGA_SUPERVISOR)
        ):
            raise PermissionDenied("Your role cannot view identifiable queue details.")

        pos_map = {str(a.id): idx + 1 for idx, a in enumerate(waiting)}
        return Response(
            {
                "mode": "staff",
                "date": today.isoformat(),
                "facility": {"id": str(facility.id), "name": facility.name, "ward": facility.ward},
                "stats": stats,
                "now_serving": AppointmentReadSerializer(in_consult, many=True).data,
                "waiting_queue": AppointmentReadSerializer(
                    waiting, many=True, context={"queue_positions": pos_map}
                ).data,
            }
        )


class AppointmentCheckInView(APIView):
    """POST /api/v1/appointments/<uuid:pk>/check-in/ — Records patient arrival & issues queue token."""

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        user: User = request.user
        apt = get_object_or_404(
            Appointment.objects.select_related("patient", "facility", "service"), pk=pk
        )
        if user.role == UserRole.PATIENT:
            raise PermissionDenied("Arrival check-in must be confirmed at the Primary Healthcare Centre reception desk.")
        _assert_can_manage_or_owns_appointment(user, apt)

        if apt.status not in ("scheduled", "missed"):
            raise ValidationError({"detail": f"Cannot check in an appointment in '{apt.status}' status."})

        with transaction.atomic():
            if apt.patient.is_vulnerable_priority and apt.priority_tier in ("scheduled", "walk_in"):
                apt.priority_tier = "vulnerable"
            apt.assign_queue_token()
            apt.status = "checked_in"
            apt.checked_in_at = timezone.now()
            apt.save(
                update_fields=[
                    "priority_tier",
                    "queue_number",
                    "queue_token",
                    "status",
                    "checked_in_at",
                    "updated_at",
                ]
            )
            record_audit_event(
                request=request,
                actor=user,
                facility=apt.facility,
                action="APPOINTMENT_CHECKED_IN",
                entity_type="Appointment",
                entity_id=str(apt.id),
                details={"queue_token": apt.queue_token, "patient_number": apt.patient.patient_number},
            )

        pos_map = queue_positions(apt.facility, apt.scheduled_date)
        return Response(AppointmentReadSerializer(apt, context={"queue_positions": pos_map}).data)


class AppointmentTriageView(APIView):
    """
    POST /api/v1/appointments/<uuid:pk>/triage/
    Strictly restricted to clinical staff (Nurse/Midwife & Medical Officer) per HOD Section 4.2 vii.
    """

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        user: User = request.user
        if user.role not in (UserRole.NURSE_MIDWIFE, UserRole.CLINICIAN):
            raise PermissionDenied("Only Nurses/Midwives and Clinicians can assign clinical triage priority.")

        apt = get_object_or_404(
            Appointment.objects.select_related("patient", "facility", "service"), pk=pk
        )
        _assert_can_manage_or_owns_appointment(user, apt)

        if apt.status not in ("scheduled", "checked_in", "triaged"):
            raise ValidationError({"detail": f"Cannot triage an appointment in '{apt.status}' status."})

        serializer = TriageUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        v = serializer.validated_data

        now = timezone.now()
        with transaction.atomic():
            if not apt.checked_in_at:
                apt.checked_in_at = now
            apt.assign_queue_token()
            apt.priority_tier = v["priority_tier"]
            apt.triage_completed_at = now
            apt.status = "triaged"
            if v.get("reason_note"):
                apt.reason = f"{apt.reason} | Triage: {v['reason_note'].strip()}".strip(" |")
            apt.save()

            record_audit_event(
                request=request,
                actor=user,
                facility=apt.facility,
                action="APPOINTMENT_TRIAGED",
                entity_type="Appointment",
                entity_id=str(apt.id),
                details={"priority_tier": apt.priority_tier, "queue_token": apt.queue_token},
            )

        pos_map = queue_positions(apt.facility, apt.scheduled_date)
        return Response(AppointmentReadSerializer(apt, context={"queue_positions": pos_map}).data)


class StartConsultationView(APIView):
    """POST /api/v1/appointments/<uuid:pk>/start-consultation/ — Records consultation_started_at."""

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        user: User = request.user
        if user.role not in (UserRole.CLINICIAN, UserRole.NURSE_MIDWIFE):
            raise PermissionDenied("Only Clinicians and Nurses/Midwives can start a clinical consultation.")

        apt = get_object_or_404(
            Appointment.objects.select_related("patient", "facility", "service"), pk=pk
        )
        _assert_can_manage_or_owns_appointment(user, apt)

        if apt.status not in ("checked_in", "triaged", "scheduled"):
            raise ValidationError({"detail": f"Cannot start consultation from '{apt.status}' status."})

        now = timezone.now()
        if not apt.checked_in_at:
            apt.checked_in_at = now
        apt.assign_queue_token()
        apt.consultation_started_at = now
        apt.assigned_clinician = user
        apt.status = "in_consultation"
        apt.save()

        record_audit_event(
            request=request,
            actor=user,
            facility=apt.facility,
            action="CONSULTATION_STARTED",
            entity_type="Appointment",
            entity_id=str(apt.id),
            details={"queue_token": apt.queue_token, "waiting_minutes": apt.waiting_minutes},
        )
        return Response(AppointmentReadSerializer(apt).data)


class CompleteConsultationView(APIView):
    """POST /api/v1/appointments/<uuid:pk>/complete/ — Records consultation_ended_at & final KPIs."""

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        user: User = request.user
        if user.role not in (UserRole.CLINICIAN, UserRole.NURSE_MIDWIFE):
            raise PermissionDenied("Only Clinicians and Nurses/Midwives can complete a clinical consultation.")

        apt = get_object_or_404(
            Appointment.objects.select_related("patient", "facility", "service"), pk=pk
        )
        _assert_can_manage_or_owns_appointment(user, apt)

        if apt.status != "in_consultation":
            raise ValidationError({"detail": "Only an active consultation can be marked completed."})

        apt.consultation_ended_at = timezone.now()
        apt.status = "completed"
        apt.save(update_fields=["consultation_ended_at", "status", "updated_at"])

        record_audit_event(
            request=request,
            actor=user,
            facility=apt.facility,
            action="CONSULTATION_COMPLETED",
            entity_type="Appointment",
            entity_id=str(apt.id),
            details={
                "queue_token": apt.queue_token,
                "waiting_minutes": apt.waiting_minutes,
                "consultation_minutes": apt.consultation_minutes,
            },
        )
        return Response(AppointmentReadSerializer(apt).data)


class RescheduleAppointmentView(APIView):
    """POST /api/v1/appointments/<uuid:pk>/reschedule/ — Accessible to authorised staff OR owning patient."""

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        user: User = request.user
        apt = get_object_or_404(
            Appointment.objects.select_related("patient", "facility", "service"), pk=pk
        )
        _assert_can_manage_or_owns_appointment(user, apt)

        if apt.status in ("completed", "cancelled", "rescheduled", "in_consultation"):
            raise ValidationError({"detail": f"Cannot reschedule an appointment in '{apt.status}' status."})

        serializer = RescheduleAppointmentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        v = serializer.validated_data

        conflict = find_conflicting_booking(
            patient=apt.patient,
            service=apt.service,
            scheduled_date=v["scheduled_date"],
            exclude_id=apt.id,
        )
        if conflict:
            raise ValidationError(
                {"detail": f"An active {apt.service.name} booking already exists on {v['scheduled_date'].isoformat()}."}
            )

        with transaction.atomic():
            apt.status = "rescheduled"
            apt.save(update_fields=["status", "updated_at"])

            new_apt = Appointment.objects.create(
                patient=apt.patient,
                facility=apt.facility,
                service=apt.service,
                booked_by=user,
                scheduled_date=v["scheduled_date"],
                scheduled_time=v.get("scheduled_time"),
                booking_channel="patient_portal" if user.role == UserRole.PATIENT else "staff_assisted",
                priority_tier="vulnerable" if apt.patient.is_vulnerable_priority else "scheduled",
                reason=v.get("reason") or apt.reason,
                voice_transcript=apt.voice_transcript,
                voice_recording_bytes=apt.voice_recording_bytes,
                voice_recording_name=apt.voice_recording_name,
                voice_recording_mime=apt.voice_recording_mime,
                voice_recording_size=apt.voice_recording_size,
                voice_duration_seconds=apt.voice_duration_seconds,
                status="scheduled",
                rescheduled_from=apt,
            )

            queue_appointment_notification(
                appointment=new_apt,
                event_type="APPOINTMENT_RESCHEDULED",
                message_en=(
                    f"Your {new_apt.service.name} visit at {new_apt.facility.name} has been rescheduled "
                    f"to {new_apt.scheduled_date.isoformat()}."
                ),
            )

            record_audit_event(
                request=request,
                actor=user,
                facility=apt.facility,
                action="APPOINTMENT_RESCHEDULED",
                entity_type="Appointment",
                entity_id=str(new_apt.id),
                details={"previous_appointment_id": str(apt.id), "new_date": new_apt.scheduled_date.isoformat()},
            )

        return Response(AppointmentReadSerializer(new_apt).data, status=status.HTTP_201_CREATED)


class CancelAppointmentView(APIView):
    """POST /api/v1/appointments/<uuid:pk>/cancel/ — Accessible to authorised staff OR owning patient."""

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        user: User = request.user
        apt = get_object_or_404(
            Appointment.objects.select_related("patient", "facility", "service"), pk=pk
        )
        _assert_can_manage_or_owns_appointment(user, apt)

        if apt.status in ("completed", "cancelled", "in_consultation"):
            raise ValidationError({"detail": f"Cannot cancel an appointment in '{apt.status}' status."})

        serializer = CancelAppointmentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        apt.status = "cancelled"
        apt.cancellation_reason = serializer.validated_data["cancellation_reason"].strip()
        apt.save(update_fields=["status", "cancellation_reason", "updated_at"])

        queue_appointment_notification(
            appointment=apt,
            event_type="APPOINTMENT_CANCELLED",
            message_en=(
                f"Your {apt.service.name} appointment on {apt.scheduled_date.isoformat()} "
                f"at {apt.facility.name} has been cancelled."
            ),
        )
        record_audit_event(
            request=request,
            actor=user,
            facility=apt.facility,
            action="APPOINTMENT_CANCELLED",
            entity_type="Appointment",
            entity_id=str(apt.id),
            details={"reason": apt.cancellation_reason},
        )
        return Response(AppointmentReadSerializer(apt).data)


class ProcessMissedAppointmentsView(APIView):
    """
    POST /api/v1/appointments/process-missed/
    Sweeps unattended past appointments into `missed`, assigns CHW/Nurse follow-up tasks,
    and triggers rule-based preventive alerts when missed_count >= 2.
    """

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        user: User = request.user
        if not (user.has_role_permission("appointments:manage") or user.role == UserRole.SYSTEM_ADMIN):
            raise PermissionDenied("Your role cannot execute missed-appointment processing.")

        facility = None if user.role == UserRole.SYSTEM_ADMIN else user.facility
        summary = mark_missed_appointments(facility=facility, actor=user, request=request)
        return Response(summary)


class AppointmentVoiceRecordingView(APIView):
    """
    GET / HEAD /api/v1/appointments/<uuid:pk>/voice-recording/
    Authorized patient/staff inline playback or download of the voice booking audio,
    with HTTP Range (206 Partial Content) support for cross-browser and mobile seeking.
    """

    permission_classes = [permissions.IsAuthenticated]

    def _get_authorized_audio(self, request, pk):
        apt = get_object_or_404(Appointment.objects.select_related("patient", "facility"), pk=pk)
        user: User = request.user
        if user.role == UserRole.PATIENT:
            if apt.patient_id not in _patient_ids_for_portal_user(user):
                raise PermissionDenied("You may only listen to voice recordings for your own appointments.")
        else:
            if not (
                user.has_role_permission("appointments:manage")
                or user.role in (UserRole.SYSTEM_ADMIN, UserRole.LGA_SUPERVISOR)
            ):
                raise PermissionDenied("Your role is not authorised to access appointment voice recordings.")
            if not user.can_access_facility(apt.facility_id):
                raise PermissionDenied("Facility access boundary: this appointment belongs to another Okene PHC.")

        if not apt.voice_recording_bytes:
            return None, None, None, None

        audio_bytes, content_type = _normalize_voice_audio_bytes(
            bytes(apt.voice_recording_bytes),
            apt.voice_recording_mime or "audio/webm",
        )
        filename = (
            (apt.voice_recording_name or "voice-booking.webm")
            .replace('"', "")
            .replace("\r", "")
            .replace("\n", "")
            .replace("\\", "_")
        )
        return apt, audio_bytes, content_type, filename

    def head(self, request, pk):
        apt, audio_bytes, content_type, filename = self._get_authorized_audio(request, pk)
        if not apt or not audio_bytes:
            return Response(
                {"detail": "No voice recording is attached to this appointment."},
                status=status.HTTP_404_NOT_FOUND,
            )
        resp = HttpResponse(status=status.HTTP_200_OK, content_type=content_type)
        resp["Content-Length"] = str(len(audio_bytes))
        resp["Accept-Ranges"] = "bytes"
        resp["Content-Disposition"] = f'inline; filename="{filename}"'
        resp["X-Content-Type-Options"] = "nosniff"
        resp["Cache-Control"] = "private, max-age=300"
        return resp

    def get(self, request, pk):
        apt, audio_bytes, content_type, filename = self._get_authorized_audio(request, pk)
        if not apt or not audio_bytes:
            return Response(
                {"detail": "No voice recording is attached to this appointment."},
                status=status.HTTP_404_NOT_FOUND,
            )

        as_download = request.query_params.get("download") == "1"
        allow_inline = content_type.startswith("audio/") or content_type.startswith("video/")
        disp_type = "attachment" if (as_download or not allow_inline) else "inline"
        total_length = len(audio_bytes)

        range_header = request.META.get("HTTP_RANGE", "").strip()
        if range_header and not as_download:
            byte_range = _parse_single_byte_range(range_header, total_length)
            if byte_range is None:
                resp = HttpResponse(status=status.HTTP_416_REQUESTED_RANGE_NOT_SATISFIABLE)
                resp["Content-Range"] = f"bytes */{total_length}"
                resp["Accept-Ranges"] = "bytes"
                return resp
            start, end = byte_range
            chunk = audio_bytes[start : end + 1]
            resp = HttpResponse(chunk, status=status.HTTP_206_PARTIAL_CONTENT, content_type=content_type)
            resp["Content-Range"] = f"bytes {start}-{end}/{total_length}"
            resp["Content-Length"] = str(len(chunk))
        else:
            resp = HttpResponse(audio_bytes, status=status.HTTP_200_OK, content_type=content_type)
            resp["Content-Length"] = str(total_length)

        resp["Accept-Ranges"] = "bytes"
        resp["Content-Disposition"] = f'{disp_type}; filename="{filename}"'
        resp["X-Content-Type-Options"] = "nosniff"
        resp["Cache-Control"] = "private, max-age=300"
        return resp
