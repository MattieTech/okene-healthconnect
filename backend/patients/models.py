import uuid
from django.conf import settings
from django.db import models, transaction
from django.utils import timezone


def generate_okene_patient_number(year: int | None = None) -> str:
    """
    Generates unique sequential Okene Patient Identification Numbers
    in official HOD Section 4.1 format: OKN-PHC-YYYY-NNNNNN (e.g. OKN-PHC-2026-000001).
    """
    target_year = year or timezone.now().year
    prefix = f"OKN-PHC-{target_year}-"
    with transaction.atomic():
        latest = (
            Patient.objects.select_for_update()
            .filter(patient_number__startswith=prefix)
            .order_by("-patient_number")
            .values_list("patient_number", flat=True)
            .first()
        )
        next_seq = 1
        if latest:
            try:
                next_seq = int(latest.split("-")[-1]) + 1
            except ValueError:
                next_seq = Patient.objects.filter(patient_number__startswith=prefix).count() + 1
        return f"{prefix}{next_seq:06d}"


class Patient(models.Model):
    """
    Master longitudinal patient identity (HOD Section 4.1 & 5.3).
    Decoupled from `users` so walk-in patients, newborns, and citizens without smartphones
    can be registered cleanly, while optionally linking to a self-service `portal_user`.
    """

    SEX_CHOICES = [
        ("female", "Female"),
        ("male", "Male"),
    ]
    LANGUAGE_CHOICES = [
        ("en", "English"),
        ("ebira", "Ebira"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    patient_number = models.CharField(max_length=24, unique=True, db_index=True)
    # Opaque QR identifier — contains zero medical or demographic data (HOD Section 5.3)
    qr_token = models.UUIDField(unique=True, default=uuid.uuid4, editable=False)

    portal_user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="patient_record",
    )
    primary_facility = models.ForeignKey(
        "facilities.Facility",
        on_delete=models.PROTECT,
        related_name="registered_patients",
    )
    household = models.ForeignKey(
        "community_health.Household",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="members",
    )
    registered_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="patients_registered",
    )

    first_name = models.CharField(max_length=80, db_index=True)
    middle_name = models.CharField(max_length=80, blank=True, default="")
    last_name = models.CharField(max_length=80, db_index=True)
    date_of_birth = models.DateField(db_index=True)
    dob_estimated = models.BooleanField(default=False)
    sex = models.CharField(max_length=16, choices=SEX_CHOICES)
    phone = models.CharField(max_length=24, blank=True, default="", db_index=True)
    email = models.EmailField(blank=True, default="")
    ward = models.CharField(max_length=80, blank=True, default="", db_index=True)
    community = models.CharField(max_length=120, blank=True, default="")
    address = models.TextField(blank=True, default="")

    blood_group = models.CharField(max_length=8, blank=True, default="")
    genotype = models.CharField(max_length=8, blank=True, default="")
    preferred_language = models.CharField(max_length=16, choices=LANGUAGE_CHOICES, default="en")
    bhcpf_enrolment_id = models.CharField(max_length=40, blank=True, default="")
    is_vulnerable_priority = models.BooleanField(default=False)
    is_synthetic_demo = models.BooleanField(default=False)
    is_active = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "patients"
        ordering = ["-created_at"]

    def save(self, *args, **kwargs):
        if not self.patient_number:
            self.patient_number = generate_okene_patient_number()
        super().save(*args, **kwargs)

    @property
    def full_name(self) -> str:
        return " ".join(p for p in [self.first_name, self.middle_name, self.last_name] if p).strip()

    def __str__(self) -> str:
        return f"{self.patient_number} — {self.full_name}"


class PatientContact(models.Model):
    CONTACT_TYPES = [
        ("next_of_kin", "Next of Kin"),
        ("emergency", "Emergency Contact"),
        ("caregiver", "Parent / Caregiver"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    patient = models.ForeignKey(Patient, on_delete=models.CASCADE, related_name="contacts")
    caregiver_user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="dependent_contacts",
    )
    contact_type = models.CharField(max_length=24, choices=CONTACT_TYPES)
    full_name = models.CharField(max_length=140)
    relationship = models.CharField(max_length=48)
    phone = models.CharField(max_length=24)
    address = models.TextField(blank=True, default="")
    receives_sms_reminders = models.BooleanField(default=True)
    is_primary = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "patient_contacts"


class PatientConsent(models.Model):
    CONSENT_TYPES = [
        ("clinical_record_storage", "Electronic Health Record Storage (NDPA 2023)"),
        ("sms_and_voice_reminders", "SMS & Appointment / Immunisation Reminders"),
        ("referral_data_sharing", "Electronic Referral Clinical Sharing"),
        ("telehealth_communication", "Remote Follow-Up Communication"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    patient = models.ForeignKey(Patient, on_delete=models.CASCADE, related_name="consents")
    consent_type = models.CharField(max_length=40, choices=CONSENT_TYPES)
    granted = models.BooleanField(default=True)
    recorded_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL)
    notes = models.TextField(blank=True, default="")
    granted_at = models.DateTimeField(auto_now_add=True)
    revoked_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "patient_consents"


class Allergy(models.Model):
    CATEGORIES = [
        ("drug", "Medication / Drug"),
        ("food", "Food"),
        ("environmental", "Environmental"),
        ("vaccine", "Vaccine Component"),
    ]
    SEVERITIES = [
        ("mild", "Mild"),
        ("moderate", "Moderate"),
        ("severe", "Severe"),
        ("life_threatening", "Life-Threatening"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    patient = models.ForeignKey(Patient, on_delete=models.PROTECT, related_name="allergies")
    allergen = models.CharField(max_length=120)
    category = models.CharField(max_length=24, choices=CATEGORIES, default="drug")
    severity = models.CharField(max_length=24, choices=SEVERITIES, default="moderate")
    reaction = models.TextField()
    recorded_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "allergies"


class MedicalHistory(models.Model):
    CATEGORIES = [
        ("chronic", "Chronic Non-Communicable Disease"),
        ("communicable", "Communicable Disease History"),
        ("surgical", "Past Surgery / Procedure"),
        ("obstetric", "Obstetric / Gynaecological"),
        ("family", "Family History"),
    ]
    STATUS_CHOICES = [
        ("active", "Active — Under Monitoring"),
        ("controlled", "Controlled"),
        ("resolved", "Resolved"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    patient = models.ForeignKey(Patient, on_delete=models.PROTECT, related_name="medical_histories")
    condition_name = models.CharField(max_length=160)
    category = models.CharField(max_length=24, choices=CATEGORIES, default="chronic")
    diagnosis_date = models.DateField(null=True, blank=True)
    status = models.CharField(max_length=24, choices=STATUS_CHOICES, default="active")
    sensitivity_level = models.CharField(
        max_length=16,
        choices=[("standard", "Standard"), ("restricted", "Restricted Sensitive")],
        default="standard",
    )
    notes = models.TextField(blank=True, default="")
    recorded_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "medical_histories"
