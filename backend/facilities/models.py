import uuid
from django.db import models


class FacilityTier(models.TextChoices):
    HEALTH_POST = "health_post", "Health Post / Dispensary"
    MCH_CLINIC = "mch_clinic", "Maternal & Child Health Clinic"
    PHC = "phc", "Primary Health Centre"
    REFERRAL_HOSPITAL = "referral_hospital", "Secondary / Tertiary Referral Hospital"


class Facility(models.Model):
    """
    Okene LGA Primary Healthcare Centres and receiving Referral Hospitals (HOD Section 2.2 & 7.1).
    Includes per-facility capability flags so modules never assume every PHC has a lab or maternity ward.
    """

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    code = models.CharField(max_length=24, unique=True)
    name = models.CharField(max_length=160)
    ward = models.CharField(max_length=80, db_index=True)
    lga = models.CharField(max_length=80, default="Okene")
    state = models.CharField(max_length=80, default="Kogi")
    facility_tier = models.CharField(max_length=32, choices=FacilityTier.choices, default=FacilityTier.PHC)
    address = models.TextField(blank=True, default="")
    phone = models.CharField(max_length=32, blank=True, default="")
    operating_hours = models.CharField(max_length=120, default="Mon–Sat: 8:00 AM – 5:00 PM")

    # Service capacity flags (HOD Section 2.1, page 3)
    has_laboratory = models.BooleanField(default=False)
    has_delivery_services = models.BooleanField(default=False)
    has_pharmacy = models.BooleanField(default=True)
    has_immunisation = models.BooleanField(default=True)
    has_telehealth = models.BooleanField(default=True)
    has_hiv_tb_services = models.BooleanField(default=False)
    is_referral_destination = models.BooleanField(default=False)
    is_active = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "facilities"
        ordering = ["is_referral_destination", "name"]

    def __str__(self) -> str:
        return f"{self.name} ({self.ward})"


class ServiceCategory(models.TextChoices):
    OUTPATIENT = "outpatient", "General Outpatient"
    ANC = "anc", "Antenatal Care"
    PNC = "pnc", "Postnatal Care"
    IMMUNISATION = "immunisation", "Child Immunisation"
    FAMILY_PLANNING = "family_planning", "Family Planning"
    CHRONIC_CARE = "chronic_care", "Chronic Disease Monitoring"
    LABORATORY = "laboratory", "Diagnostic Laboratory"
    PHARMACY = "pharmacy", "Pharmacy & Essential Drugs"
    COMMUNITY_HEALTH = "community_health", "Community Health Outreach"
    TELEHEALTH = "telehealth", "Remote Consultation"


class ServiceCatalogue(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    code = models.CharField(max_length=32, unique=True)
    name = models.CharField(max_length=120)
    category = models.CharField(max_length=40, choices=ServiceCategory.choices)
    queue_prefix = models.CharField(max_length=8, default="GOPD")
    default_duration_mins = models.PositiveIntegerField(default=20)
    requires_capability = models.CharField(max_length=40, blank=True, default="")
    description = models.TextField(blank=True, default="")
    is_active = models.BooleanField(default=True)

    class Meta:
        db_table = "service_catalogues"
        ordering = ["name"]

    def __str__(self) -> str:
        return f"{self.name} [{self.queue_prefix}]"
