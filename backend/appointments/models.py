import uuid
from django.conf import settings
from django.db import models, transaction


class Appointment(models.Model):
    BOOKING_CHANNELS = [
        ("patient_portal", "Patient Online Portal"),
        ("patient_voice", "Patient Voice Booking"),
        ("staff_assisted", "Staff-Assisted Registration"),
        ("follow_up", "Clinician Follow-Up"),
        ("chw_referral", "Community Health Worker Referral"),
    ]
    PRIORITY_TIERS = [
        ("emergency", "Emergency Triage"),
        ("vulnerable", "Vulnerable / High-Risk Priority"),
        ("scheduled", "Scheduled Appointment"),
        ("walk_in", "Routine Walk-In"),
    ]
    STATUS_CHOICES = [
        ("scheduled", "Scheduled"),
        ("checked_in", "Checked In — Waiting"),
        ("triaged", "Triaged — Ready for Consultation"),
        ("in_consultation", "In Consultation"),
        ("completed", "Completed"),
        ("rescheduled", "Rescheduled"),
        ("cancelled", "Cancelled"),
        ("missed", "Missed Appointment"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    patient = models.ForeignKey("patients.Patient", on_delete=models.PROTECT, related_name="appointments")
    facility = models.ForeignKey("facilities.Facility", on_delete=models.PROTECT, related_name="appointments")
    service = models.ForeignKey("facilities.ServiceCatalogue", on_delete=models.PROTECT, related_name="appointments")
    booked_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="booked_appointments"
    )
    assigned_clinician = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="assigned_appointments"
    )

    scheduled_date = models.DateField(db_index=True)
    scheduled_time = models.TimeField(null=True, blank=True)
    booking_channel = models.CharField(max_length=24, choices=BOOKING_CHANNELS, default="staff_assisted")
    priority_tier = models.CharField(max_length=24, choices=PRIORITY_TIERS, default="scheduled")
    queue_number = models.PositiveIntegerField(null=True, blank=True)
    queue_token = models.CharField(max_length=20, blank=True, default="")
    reason = models.TextField(blank=True, default="")
    voice_transcript = models.TextField(blank=True, default="")
    voice_recording_bytes = models.BinaryField(null=True, blank=True)
    voice_recording_name = models.CharField(max_length=255, blank=True, default="")
    voice_recording_mime = models.CharField(max_length=120, blank=True, default="")
    voice_recording_size = models.PositiveIntegerField(null=True, blank=True)
    voice_duration_seconds = models.PositiveSmallIntegerField(null=True, blank=True)
    status = models.CharField(max_length=24, choices=STATUS_CHOICES, default="scheduled", db_index=True)

    checked_in_at = models.DateTimeField(null=True, blank=True)
    triage_completed_at = models.DateTimeField(null=True, blank=True)
    consultation_started_at = models.DateTimeField(null=True, blank=True)
    consultation_ended_at = models.DateTimeField(null=True, blank=True)
    cancellation_reason = models.TextField(blank=True, default="")
    rescheduled_from = models.ForeignKey(
        "self", null=True, blank=True, on_delete=models.SET_NULL, related_name="rescheduled_to"
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "appointments"
        ordering = ["scheduled_date", "queue_number", "created_at"]

    def assign_queue_token(self) -> None:
        if self.queue_number and self.queue_token:
            return
        with transaction.atomic():
            last_num = (
                Appointment.objects.select_for_update()
                .filter(facility_id=self.facility_id, scheduled_date=self.scheduled_date, service_id=self.service_id)
                .exclude(queue_number__isnull=True)
                .order_by("-queue_number")
                .values_list("queue_number", flat=True)
                .first()
            )
            next_num = (last_num or 0) + 1
            prefix = self.service.queue_prefix or "PHC"
            self.queue_number = next_num
            self.queue_token = f"{prefix}-{next_num:03d}"

    @property
    def waiting_minutes(self) -> float | None:
        if self.checked_in_at and self.consultation_started_at:
            delta = (self.consultation_started_at - self.checked_in_at).total_seconds() / 60.0
            return round(max(delta, 0.0), 1)
        return None

    @property
    def consultation_minutes(self) -> float | None:
        if self.consultation_started_at and self.consultation_ended_at:
            delta = (self.consultation_ended_at - self.consultation_started_at).total_seconds() / 60.0
            return round(max(delta, 0.0), 1)
        return None
