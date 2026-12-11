import uuid
from django.conf import settings
from django.db import models


class LabRequest(models.Model):
    STATUS_CHOICES = [
        ("requested", "Requested"),
        ("sample_collected", "Sample Collected"),
        ("in_progress", "In Progress"),
        ("completed", "Completed"),
        ("referred_external", "Referred to External Lab"),
        ("cancelled", "Cancelled"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    visit = models.ForeignKey(
        "consultations.Visit", null=True, blank=True, on_delete=models.SET_NULL, related_name="lab_requests"
    )
    patient = models.ForeignKey("patients.Patient", on_delete=models.PROTECT, related_name="lab_requests")
    facility = models.ForeignKey("facilities.Facility", on_delete=models.PROTECT, related_name="lab_requests")
    requested_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT)
    test_code = models.CharField(max_length=32)
    test_name = models.CharField(max_length=140)
    priority = models.CharField(max_length=16, choices=[("urgent", "Urgent"), ("routine", "Routine")], default="routine")
    status = models.CharField(max_length=24, choices=STATUS_CHOICES, default="requested", db_index=True)
    external_lab_facility = models.CharField(max_length=160, blank=True, default="")
    clinical_indication = models.TextField(blank=True, default="")
    requested_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "lab_requests"
        ordering = ["-requested_at"]


class LabResult(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    lab_request = models.OneToOneField(LabRequest, on_delete=models.PROTECT, related_name="result")
    recorded_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT)
    result_value = models.CharField(max_length=180)
    unit = models.CharField(max_length=32, blank=True, default="")
    reference_range = models.CharField(max_length=80, blank=True, default="")
    is_abnormal = models.BooleanField(default=False, db_index=True)
    interpretation_notes = models.TextField(blank=True, default="")
    recorded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "lab_results"
