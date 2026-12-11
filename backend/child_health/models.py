import uuid
from django.conf import settings
from django.db import models


class GrowthMeasurement(models.Model):
    NUTRITION_CLASSES = [
        ("normal", "Normal Nutritional Status"),
        ("moderate_acute_malnutrition", "Moderate Acute Malnutrition (MAM)"),
        ("severe_acute_malnutrition", "Severe Acute Malnutrition (SAM)"),
        ("at_risk_overweight", "At Risk / Overweight"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    patient = models.ForeignKey("patients.Patient", on_delete=models.PROTECT, related_name="growth_measurements")
    facility = models.ForeignKey("facilities.Facility", on_delete=models.PROTECT)
    recorded_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL)
    measured_date = models.DateField()
    age_in_months = models.DecimalField(max_digits=5, decimal_places=1)
    weight_kg = models.DecimalField(max_digits=5, decimal_places=2)
    height_cm = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    head_circumference_cm = models.DecimalField(max_digits=4, decimal_places=1, null=True, blank=True)
    muac_cm = models.DecimalField(max_digits=4, decimal_places=1, null=True, blank=True)
    nutrition_classification = models.CharField(max_length=32, choices=NUTRITION_CLASSES, default="normal")
    feeding_practice = models.CharField(max_length=48, blank=True, default="")
    notes = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "growth_measurements"
        ordering = ["-measured_date"]
