from datetime import date
from rest_framework import serializers

from facilities.models import Facility, ServiceCatalogue
from patients.models import Patient
from .models import Appointment
from .services import minutes_since


class AppointmentReadSerializer(serializers.ModelSerializer):
    patient_number = serializers.CharField(source="patient.patient_number", read_only=True)
    patient_name = serializers.CharField(source="patient.full_name", read_only=True)
    patient_sex = serializers.CharField(source="patient.sex", read_only=True)
    patient_dob = serializers.DateField(source="patient.date_of_birth", read_only=True)
    patient_is_vulnerable = serializers.BooleanField(source="patient.is_vulnerable_priority", read_only=True)
    facility_name = serializers.CharField(source="facility.name", read_only=True)
    facility_ward = serializers.CharField(source="facility.ward", read_only=True)
    service_name = serializers.CharField(source="service.name", read_only=True)
    service_category = serializers.CharField(source="service.category", read_only=True)
    assigned_clinician_name = serializers.CharField(
        source="assigned_clinician.full_name", read_only=True, default=""
    )
    status_label = serializers.CharField(source="get_status_display", read_only=True)
    priority_label = serializers.CharField(source="get_priority_tier_display", read_only=True)
    waiting_minutes = serializers.FloatField(read_only=True)
    consultation_minutes = serializers.FloatField(read_only=True)
    current_wait_minutes = serializers.SerializerMethodField()
    queue_position = serializers.SerializerMethodField()
    has_voice_recording = serializers.SerializerMethodField()
    voice_recording_url = serializers.SerializerMethodField()

    class Meta:
        model = Appointment
        fields = [
            "id",
            "patient",
            "patient_number",
            "patient_name",
            "patient_sex",
            "patient_dob",
            "patient_is_vulnerable",
            "facility",
            "facility_name",
            "facility_ward",
            "service",
            "service_name",
            "service_category",
            "assigned_clinician",
            "assigned_clinician_name",
            "scheduled_date",
            "scheduled_time",
            "booking_channel",
            "priority_tier",
            "priority_label",
            "queue_number",
            "queue_token",
            "queue_position",
            "reason",
            "voice_transcript",
            "has_voice_recording",
            "voice_recording_url",
            "voice_recording_mime",
            "voice_recording_size",
            "voice_duration_seconds",
            "status",
            "status_label",
            "checked_in_at",
            "triage_completed_at",
            "consultation_started_at",
            "consultation_ended_at",
            "waiting_minutes",
            "consultation_minutes",
            "current_wait_minutes",
            "cancellation_reason",
            "rescheduled_from",
            "created_at",
        ]

    def get_current_wait_minutes(self, obj: Appointment) -> float | None:
        if obj.status in ("checked_in", "triaged") and obj.checked_in_at:
            return minutes_since(obj.checked_in_at)
        return None

    def get_queue_position(self, obj: Appointment) -> int | None:
        positions: dict[str, int] = self.context.get("queue_positions") or {}
        return positions.get(str(obj.id))

    def get_has_voice_recording(self, obj: Appointment) -> bool:
        return bool(obj.voice_recording_bytes)

    def get_voice_recording_url(self, obj: Appointment) -> str | None:
        if obj.voice_recording_bytes:
            return f"/api/v1/appointments/{obj.id}/voice-recording/"
        return None


class AppointmentCreateSerializer(serializers.Serializer):
    patient_id = serializers.UUIDField(required=False, allow_null=True)
    facility_id = serializers.UUIDField(required=False, allow_null=True)
    service_id = serializers.UUIDField()
    scheduled_date = serializers.DateField()
    scheduled_time = serializers.TimeField(required=False, allow_null=True)
    priority_tier = serializers.ChoiceField(
        choices=["emergency", "vulnerable", "scheduled", "walk_in"],
        required=False,
        default="scheduled",
    )
    booking_channel = serializers.ChoiceField(
        choices=["patient_portal", "patient_voice", "staff_assisted", "follow_up", "chw_referral"],
        required=False,
        default="staff_assisted",
    )
    reason = serializers.CharField(required=False, allow_blank=True, default="", max_length=500)
    voice_transcript = serializers.CharField(required=False, allow_blank=True, default="", max_length=2000)
    voice_duration_seconds = serializers.IntegerField(required=False, allow_null=True, min_value=1, max_value=3600)
    immediate_checkin = serializers.BooleanField(required=False, default=False)

    def validate_scheduled_date(self, value: date) -> date:
        if value < date.today():
            raise serializers.ValidationError("Appointment date cannot be in the past.")
        return value

    def validate_service_id(self, value):
        if not ServiceCatalogue.objects.filter(pk=value, is_active=True).exists():
            raise serializers.ValidationError("Select a valid healthcare service.")
        return value

    def validate_facility_id(self, value):
        if value and not Facility.objects.filter(pk=value, is_active=True).exists():
            raise serializers.ValidationError("Select an active Okene healthcare facility.")
        return value

    def validate_patient_id(self, value):
        if value and not Patient.objects.filter(pk=value, is_active=True).exists():
            raise serializers.ValidationError("Select an active registered patient.")
        return value


class TriageUpdateSerializer(serializers.Serializer):
    priority_tier = serializers.ChoiceField(choices=["emergency", "vulnerable", "scheduled", "walk_in"])
    reason_note = serializers.CharField(required=False, allow_blank=True, default="", max_length=400)


class RescheduleAppointmentSerializer(serializers.Serializer):
    scheduled_date = serializers.DateField()
    scheduled_time = serializers.TimeField(required=False, allow_null=True)
    reason = serializers.CharField(required=False, allow_blank=True, default="", max_length=300)

    def validate_scheduled_date(self, value: date) -> date:
        if value < date.today():
            raise serializers.ValidationError("New appointment date cannot be in the past.")
        return value


class CancelAppointmentSerializer(serializers.Serializer):
    cancellation_reason = serializers.CharField(required=True, min_length=3, max_length=300)
