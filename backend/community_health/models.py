import uuid
from django.conf import settings
from django.db import models


class Household(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    household_code = models.CharField(max_length=32, unique=True)
    facility = models.ForeignKey("facilities.Facility", on_delete=models.PROTECT, related_name="households")
    registered_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="registered_households"
    )
    ward = models.CharField(max_length=80, db_index=True)
    community = models.CharField(max_length=120)
    head_of_household_name = models.CharField(max_length=140)
    phone = models.CharField(max_length=24, blank=True, default="")
    address_landmark = models.TextField(blank=True, default="")
    has_treated_mosquito_nets = models.BooleanField(default=False)
    water_source = models.CharField(max_length=64, blank=True, default="")
    sanitation_type = models.CharField(max_length=64, blank=True, default="")
    is_synthetic_demo = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "households"
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"{self.household_code} — {self.head_of_household_name} ({self.ward})"


class CommunityOutreach(models.Model):
    ACTIVITY_TYPES = [
        ("outreach_clinic", "Mobile Outreach Clinic"),
        ("community_screening", "Community Health Screening"),
        ("health_education_campaign", "Health Education Campaign"),
        ("immunisation_drive", "Community Immunisation Drive"),
    ]
    STATUS_CHOICES = [
        ("scheduled", "Scheduled"),
        ("completed", "Completed"),
        ("cancelled", "Cancelled"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    facility = models.ForeignKey("facilities.Facility", on_delete=models.PROTECT, related_name="outreaches")
    lead_chw = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="led_outreaches"
    )
    ward = models.CharField(max_length=80)
    community = models.CharField(max_length=120)
    activity_type = models.CharField(max_length=32, choices=ACTIVITY_TYPES)
    title = models.CharField(max_length=180)
    scheduled_date = models.DateField()
    status = models.CharField(max_length=24, choices=STATUS_CHOICES, default="scheduled")
    participants_count = models.PositiveIntegerField(default=0)
    screened_count = models.PositiveIntegerField(default=0)
    referrals_generated = models.PositiveIntegerField(default=0)
    summary_notes = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "community_outreaches"
        ordering = ["-scheduled_date"]


class HouseholdVisit(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    household = models.ForeignKey(Household, on_delete=models.PROTECT, related_name="visits")
    chw = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="household_visits")
    visit_date = models.DateField()
    purpose = models.CharField(max_length=120)
    pregnant_women_identified = models.PositiveSmallIntegerField(default=0)
    under_five_children_checked = models.PositiveSmallIntegerField(default=0)
    findings = models.TextField(blank=True, default="")
    follow_up_required = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "household_visits"
        ordering = ["-visit_date"]
