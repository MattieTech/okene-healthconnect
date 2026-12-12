import uuid
from django.conf import settings
from django.db import models
from django.utils import timezone


class Visit(models.Model):
    VISIT_TYPES = [
        ("outpatient", "General Outpatient Consultation"),
        ("anc", "Antenatal Care Visit"),
        ("pnc", "Postnatal Care Visit"),
        ("immunisation", "Child Immunisation Visit"),
        ("family_planning", "Family Planning Consultation"),
        ("chronic_review", "Chronic Disease Follow-Up"),
        ("emergency", "Emergency Triage & Stabilization"),
        ("telehealth", "Remote Consultation"),
    ]
    OUTCOMES = [
        ("treated_outpatient", "Treated as Outpatient"),
        ("admitted_observation", "Admitted for Short Observation"),
        ("referred_higher_facility", "Referred to Higher Facility"),
        ("follow_up_scheduled", "Follow-Up Scheduled"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    visit_number = models.CharField(max_length=28, unique=True)
    patient = models.ForeignKey("patients.Patient", on_delete=models.PROTECT, related_name="visits")
    facility = models.ForeignKey("facilities.Facility", on_delete=models.PROTECT, related_name="visits")
    appointment = models.ForeignKey(
        "appointments.Appointment", null=True, blank=True, on_delete=models.SET_NULL, related_name="visits"
    )
    attending_staff = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="attended_visits"
    )
    visit_type = models.CharField(max_length=32, choices=VISIT_TYPES, default="outpatient")
    sensitivity_level = models.CharField(
        max_length=16,
        choices=[("standard", "Standard"), ("restricted", "Restricted Sensitive")],
        default="standard",
    )

    chief_complaint = models.TextField()
    history_of_present_illness = models.TextField(blank=True, default="")
    physical_examination = models.TextField(blank=True, default="")
    clinical_assessment = models.TextField(blank=True, default="")
    treatment_plan = models.TextField(blank=True, default="")
    follow_up_date = models.DateField(null=True, blank=True)
    outcome = models.CharField(max_length=32, choices=OUTCOMES, default="treated_outpatient")

    consultation_started_at = models.DateTimeField(default=timezone.now)
    consultation_ended_at = models.DateTimeField(null=True, blank=True)
    offline_client_uuid = models.UUIDField(unique=True, null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "visits"
        ordering = ["-consultation_started_at"]


class VitalSign(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    visit = models.ForeignKey(Visit, null=True, blank=True, on_delete=models.CASCADE, related_name="vital_signs")
    patient = models.ForeignKey("patients.Patient", on_delete=models.PROTECT, related_name="vital_signs")
    recorded_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL)

    systolic_bp = models.PositiveSmallIntegerField(null=True, blank=True)
    diastolic_bp = models.PositiveSmallIntegerField(null=True, blank=True)
    temperature_c = models.DecimalField(max_digits=4, decimal_places=1, null=True, blank=True)
    pulse_bpm = models.PositiveSmallIntegerField(null=True, blank=True)
    respiratory_rate = models.PositiveSmallIntegerField(null=True, blank=True)
    spo2_pct = models.PositiveSmallIntegerField(null=True, blank=True)
    weight_kg = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    height_cm = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    muac_cm = models.DecimalField(max_digits=4, decimal_places=1, null=True, blank=True)
    blood_glucose_mmol = models.DecimalField(max_digits=4, decimal_places=1, null=True, blank=True)
    glucose_context = models.CharField(max_length=16, blank=True, default="")
    is_abnormal = models.BooleanField(default=False)
    recorded_at = models.DateTimeField(default=timezone.now)

    class Meta:
        db_table = "vital_signs"
        ordering = ["-recorded_at"]


class Diagnosis(models.Model):
    DISEASE_CATEGORIES = [
        ("malaria", "Malaria"),
        ("tuberculosis", "Tuberculosis"),
        ("hiv_related", "HIV/AIDS-Related Services"),
        ("hypertension", "Hypertension"),
        ("diabetes", "Diabetes Mellitus"),
        ("respiratory_infection", "Respiratory Infection"),
        ("diarrhoeal_disease", "Diarrhoeal Disease"),
        ("maternal_condition", "Maternal / Obstetric Condition"),
        ("nutritional", "Nutritional Disorder"),
        ("other", "Other Primary Care Condition"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    visit = models.ForeignKey(Visit, on_delete=models.CASCADE, related_name="diagnoses")
    patient = models.ForeignKey("patients.Patient", on_delete=models.PROTECT, related_name="diagnoses")
    diagnosed_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT)
    icd_code = models.CharField(max_length=16, blank=True, default="")
    disease_category = models.CharField(max_length=32, choices=DISEASE_CATEGORIES, db_index=True)
    certainty = models.CharField(
        max_length=16, choices=[("provisional", "Provisional"), ("confirmed", "Confirmed")], default="confirmed"
    )
    title = models.CharField(max_length=180)
    clinical_notes = models.TextField(blank=True, default="")
    is_chronic_enrolled = models.BooleanField(default=False)
    medication_adherence = models.CharField(max_length=24, blank=True, default="")
    next_review_date = models.DateField(null=True, blank=True)
    sensitivity_level = models.CharField(
        max_length=16, choices=[("standard", "Standard"), ("restricted", "Restricted")], default="standard"
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "diagnoses"
        ordering = ["-created_at"]


class TelehealthMessage(models.Model):
    """Remote consultation advice & messaging thread attached to a telehealth Visit (HOD Section 2.3G)."""

    MODES = [
        ("text", "Private Text Message"),
        ("audio_note", "Voice Note / Audio Advice"),
        ("attachment", "Medical Document / Attachment"),
        ("video_summary", "Video Consultation Summary"),
        ("call_log", "Voice / Video Call Event"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    visit = models.ForeignKey(Visit, on_delete=models.CASCADE, related_name="telehealth_messages")
    sender = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="telehealth_messages")
    mode = models.CharField(max_length=24, choices=MODES, default="text")
    message_text = models.TextField(blank=True, default="")
    client_message_id = models.CharField(max_length=64, null=True, blank=True, db_index=True)

    attachment_file = models.FileField(upload_to="telehealth_attachments/%Y/%m/", null=True, blank=True)
    attachment_bytes = models.BinaryField(null=True, blank=True)
    attachment_name = models.CharField(max_length=255, blank=True, default="")
    attachment_mime = models.CharField(max_length=120, blank=True, default="")
    attachment_size = models.PositiveIntegerField(null=True, blank=True)
    audio_duration_seconds = models.PositiveSmallIntegerField(null=True, blank=True)

    delivered_at = models.DateTimeField(null=True, blank=True)
    read_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "telehealth_messages"
        ordering = ["created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["visit", "client_message_id"],
                condition=models.Q(client_message_id__isnull=False),
                name="uniq_telehealth_client_msg_per_visit",
            )
        ]


class TelehealthCallSession(models.Model):
    """WebRTC signaling session for voice and video calls attached to a telehealth Visit."""

    CALL_TYPES = [
        ("audio", "Voice Call"),
        ("video", "Video Call"),
    ]
    STATUS_CHOICES = [
        ("ringing", "Ringing"),
        ("active", "Active"),
        ("ended", "Ended"),
        ("rejected", "Rejected"),
        ("missed", "Missed"),
        ("failed", "Failed"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    visit = models.ForeignKey(Visit, on_delete=models.CASCADE, related_name="telehealth_calls")
    caller = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="initiated_telehealth_calls"
    )
    callee = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="received_telehealth_calls",
    )
    call_type = models.CharField(max_length=12, choices=CALL_TYPES, default="audio")
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="ringing", db_index=True)
    offer_sdp = models.TextField(blank=True, default="")
    answer_sdp = models.TextField(blank=True, default="")
    caller_ice_candidates = models.JSONField(default=list, blank=True)
    callee_ice_candidates = models.JSONField(default=list, blank=True)
    started_at = models.DateTimeField(auto_now_add=True)
    answered_at = models.DateTimeField(null=True, blank=True)
    ended_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "telehealth_calls"
        ordering = ["-started_at"]
