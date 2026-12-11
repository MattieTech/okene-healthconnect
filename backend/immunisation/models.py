import uuid
from django.conf import settings
from django.db import models


class VaccineSchedule(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    vaccine_code = models.CharField(max_length=24, unique=True)
    vaccine_name = models.CharField(max_length=120)
    dose_number = models.PositiveSmallIntegerField(default=1)
    recommended_age_weeks = models.PositiveSmallIntegerField(default=0)
    milestone_label = models.CharField(max_length=40)
    route_of_administration = models.CharField(max_length=32)
    target_disease = models.CharField(max_length=160)
    is_active = models.BooleanField(default=True)

    class Meta:
        db_table = "vaccine_schedules"
        ordering = ["recommended_age_weeks", "vaccine_code"]

    def __str__(self) -> str:
        return f"{self.vaccine_code} ({self.milestone_label})"


class ImmunisationRecord(models.Model):
    STATUS_CHOICES = [
        ("scheduled", "Scheduled"),
        ("administered", "Administered"),
        ("overdue", "Overdue — Defaulter"),
        ("contraindicated", "Contraindicated"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    patient = models.ForeignKey("patients.Patient", on_delete=models.PROTECT, related_name="immunisation_records")
    vaccine_schedule = models.ForeignKey(VaccineSchedule, on_delete=models.PROTECT)
    facility = models.ForeignKey("facilities.Facility", null=True, blank=True, on_delete=models.SET_NULL)
    inventory_batch = models.ForeignKey("pharmacy.InventoryBatch", null=True, blank=True, on_delete=models.SET_NULL)
    administered_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL)
    due_date = models.DateField(db_index=True)
    date_administered = models.DateField(null=True, blank=True)
    batch_number_text = models.CharField(max_length=64, blank=True, default="")
    status = models.CharField(max_length=24, choices=STATUS_CHOICES, default="scheduled", db_index=True)
    aefi_observed = models.BooleanField(default=False)
    notes = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "immunisation_records"
        unique_together = [("patient", "vaccine_schedule")]
        ordering = ["due_date"]
