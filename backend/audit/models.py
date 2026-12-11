import uuid
from django.conf import settings
from django.core.exceptions import PermissionDenied
from django.db import models


class AuditLog(models.Model):
    """
    Append-only, SHA-256 hash-chained tamper-evident audit record (HOD Section 8.2).
    Every critical access, creation, modification, dispensing, or login attempt is chained.
    """

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    sequence_no = models.BigIntegerField(unique=True, db_index=True)
    actor_user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="audit_events",
    )
    actor_role = models.CharField(max_length=32, default="anonymous")
    facility = models.ForeignKey(
        "facilities.Facility",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="audit_events",
    )
    action = models.CharField(max_length=64, db_index=True)
    entity_type = models.CharField(max_length=64, db_index=True)
    entity_id = models.CharField(max_length=64, blank=True, default="")
    details = models.JSONField(default=dict, blank=True)
    ip_address = models.CharField(max_length=64, blank=True, default="")
    user_agent = models.CharField(max_length=255, blank=True, default="")
    prev_hash = models.CharField(max_length=64)
    record_hash = models.CharField(max_length=64, db_index=True)
    created_at = models.DateTimeField()

    class Meta:
        db_table = "audit_logs"
        ordering = ["-sequence_no"]

    def save(self, *args, **kwargs):
        if not self._state.adding and AuditLog.objects.filter(pk=self.pk).exists():
            raise PermissionDenied("Tamper-evident audit logs are append-only and cannot be modified.")
        super().save(*args, **kwargs)

    def delete(self, *args, **kwargs):
        raise PermissionDenied("Tamper-evident audit logs cannot be deleted.")


class WorkflowTiming(models.Model):
    """Non-invasive operational benchmark telemetry for HOD Section 11.2 / 11.3 evaluation."""

    METRIC_CHOICES = [
        ("patient_registration_ms", "Patient Registration Time (ms)"),
        ("record_retrieval_ms", "Patient Record Retrieval Time (ms)"),
        ("qr_lookup_ms", "QR Patient Card Lookup Time (ms)"),
        ("offline_sync_ms", "Offline Synchronisation Duration (ms)"),
        ("api_response_ms", "API Endpoint Response Time (ms)"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    facility = models.ForeignKey(
        "facilities.Facility",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
    )
    actor_role = models.CharField(max_length=32, blank=True, default="")
    metric_name = models.CharField(max_length=48, choices=METRIC_CHOICES, db_index=True)
    duration_ms = models.PositiveIntegerField()
    success = models.BooleanField(default=True)
    recorded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "workflow_timings"
        ordering = ["-recorded_at"]
