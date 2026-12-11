import uuid
from django.conf import settings
from django.db import models


class RecommendationRule(models.Model):
    CATEGORIES = [
        ("maternal_anc", "Maternal & Antenatal Monitoring"),
        ("child_immunisation", "Child Immunisation Defaulter"),
        ("chronic_ncd", "Chronic Disease (Hypertension / Diabetes)"),
        ("appointment_followup", "Missed Appointment Follow-Up"),
        ("inventory", "Predictive Drug Stock Monitoring"),
    ]
    SEVERITIES = [
        ("low", "Low"),
        ("moderate", "Moderate"),
        ("high", "High"),
        ("critical", "Critical — Urgent Clinical Review"),
    ]

    code = models.CharField(max_length=48, primary_key=True)
    name = models.CharField(max_length=160)
    category = models.CharField(max_length=32, choices=CATEGORIES)
    severity = models.CharField(max_length=16, choices=SEVERITIES, default="moderate")
    threshold_config = models.JSONField(default=dict)
    recommendation_template = models.TextField()
    approved_by_role = models.CharField(max_length=80, default="Medical Officer / Clinical Protocol")
    is_active = models.BooleanField(default=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "recommendation_rules"


class PreventiveAlert(models.Model):
    """
    Phase 1 Rule-Based Preventive Recommendation output (HOD Section 5.1).
    Never performs autonomous medical diagnosis; strictly flags observable threshold triggers for clinical staff.
    """

    STATUS_CHOICES = [
        ("open", "Open — Pending Clinical Review"),
        ("assigned_followup", "Assigned for Follow-Up"),
        ("reviewed_actioned", "Reviewed & Actioned"),
        ("dismissed_clinician", "Reviewed & Dismissed by Clinician"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    patient = models.ForeignKey(
        "patients.Patient", null=True, blank=True, on_delete=models.CASCADE, related_name="preventive_alerts"
    )
    facility = models.ForeignKey("facilities.Facility", on_delete=models.CASCADE, related_name="preventive_alerts")
    rule = models.ForeignKey(RecommendationRule, on_delete=models.PROTECT)
    severity = models.CharField(max_length=16, default="moderate", db_index=True)
    title = models.CharField(max_length=180)
    trigger_evidence = models.TextField()
    recommended_action = models.TextField()
    status = models.CharField(max_length=28, choices=STATUS_CHOICES, default="open", db_index=True)
    reviewed_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL)
    review_notes = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)
    resolved_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "preventive_alerts"
        ordering = ["-created_at"]


class FollowUpTask(models.Model):
    TASK_TYPES = [
        ("immunisation_defaulter", "Immunisation Defaulter Home Follow-Up"),
        ("missed_anc", "Missed Antenatal Appointment"),
        ("missed_appointment", "General Missed Appointment"),
        ("chronic_disease_review", "Chronic Disease Adherence / BP Review"),
        ("abnormal_lab_followup", "Abnormal Laboratory Result Review"),
        ("referral_tracking", "Hospital Referral Attendance Check"),
    ]
    STATUS_CHOICES = [
        ("pending", "Pending"),
        ("in_progress", "In Progress"),
        ("completed", "Completed"),
        ("unreachable", "Patient Unreachable"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    patient = models.ForeignKey("patients.Patient", on_delete=models.PROTECT, related_name="follow_up_tasks")
    facility = models.ForeignKey("facilities.Facility", on_delete=models.PROTECT, related_name="follow_up_tasks")
    preventive_alert = models.ForeignKey(
        PreventiveAlert, null=True, blank=True, on_delete=models.SET_NULL, related_name="follow_up_tasks"
    )
    assigned_to = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="assigned_followups"
    )
    task_type = models.CharField(max_length=32, choices=TASK_TYPES)
    priority = models.CharField(
        max_length=16, choices=[("high", "High"), ("normal", "Normal"), ("low", "Low")], default="normal"
    )
    reason = models.TextField()
    due_date = models.DateField(db_index=True)
    status = models.CharField(max_length=24, choices=STATUS_CHOICES, default="pending", db_index=True)
    outcome_notes = models.TextField(blank=True, default="")
    completed_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "follow_up_tasks"
        ordering = ["due_date"]
