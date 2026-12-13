import uuid
from django.conf import settings
from django.db import models


class HealthEducationArticle(models.Model):
    CATEGORIES = [
        ("maternal_health", "Maternal & Antenatal Health"),
        ("child_nutrition", "Child Growth & Nutrition"),
        ("immunisation", "Childhood Immunisation"),
        ("malaria_prevention", "Malaria Prevention"),
        ("family_planning", "Family Planning"),
        ("hygiene_sanitation", "Hygiene & Sanitation"),
        ("chronic_disease", "Hypertension & Diabetes Care"),
        ("emergency_guidance", "Emergency Warning Signs"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    slug = models.SlugField(max_length=120, unique=True)
    category = models.CharField(max_length=32, choices=CATEGORIES)
    title_en = models.CharField(max_length=180)
    summary_en = models.TextField()
    body_en = models.TextField()

    # Multilingual Ebira support — surfaced only when ebira_translation_validated = True (HOD Section 4.10)
    title_ebira = models.CharField(max_length=180, blank=True, default="")
    summary_ebira = models.TextField(blank=True, default="")
    body_ebira = models.TextField(blank=True, default="")
    ebira_translation_validated = models.BooleanField(default=False)
    validated_by = models.CharField(max_length=140, blank=True, default="")

    is_published = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "health_education_articles"
        ordering = ["title_en"]


class Notification(models.Model):
    CHANNELS = [
        ("sms", "SMS Gateway"),
        ("email", "Email"),
        ("in_app", "In-App Notification"),
    ]
    STATUS_CHOICES = [
        ("queued", "Queued"),
        ("sent", "Sent"),
        ("delivered", "Delivered"),
        ("failed", "Failed"),
        ("not_configured", "Provider Not Configured"),
        ("read", "Read"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    patient = models.ForeignKey(
        "patients.Patient", null=True, blank=True, on_delete=models.CASCADE, related_name="notifications"
    )
    recipient_user = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.CASCADE, related_name="notifications"
    )
    channel = models.CharField(max_length=16, choices=CHANNELS, default="in_app")
    language = models.CharField(max_length=16, choices=[("en", "English"), ("ebira", "Ebira")], default="en")
    notification_type = models.CharField(max_length=32)
    subject = models.CharField(max_length=160, blank=True, default="")
    message = models.TextField()
    action_url = models.CharField(max_length=255, blank=True, default="")
    dedup_key = models.CharField(max_length=120, blank=True, default="", db_index=True)
    delivery_status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="queued")
    retry_count = models.PositiveSmallIntegerField(default=0)
    last_error = models.TextField(blank=True, default="")
    sent_at = models.DateTimeField(null=True, blank=True)
    read_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "notifications"
        ordering = ["-created_at"]


class NotificationPreference(models.Model):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="notification_preference"
    )
    in_app_enabled = models.BooleanField(default=True)
    email_enabled = models.BooleanField(default=True)
    sms_enabled = models.BooleanField(default=True)
    preferred_language = models.CharField(
        max_length=16, choices=[("en", "English"), ("ebira", "Ebira")], default="en"
    )
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "notification_preferences"


class PushSubscription(models.Model):
    """Web Push (VAPID) subscription for background/closed-tab call & message alerts."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="push_subscriptions"
    )
    endpoint = models.TextField(unique=True)
    p256dh = models.TextField()
    auth = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "push_subscriptions"
        ordering = ["-updated_at"]


class PatientFeedback(models.Model):
    """Patient feedback & service quality monitoring across 6 HOD Section 5.5 dimensions."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    facility = models.ForeignKey("facilities.Facility", on_delete=models.PROTECT, related_name="feedback_entries")
    patient = models.ForeignKey("patients.Patient", null=True, blank=True, on_delete=models.SET_NULL)
    is_anonymous = models.BooleanField(default=False)
    waiting_time_rating = models.PositiveSmallIntegerField()
    staff_responsiveness_rating = models.PositiveSmallIntegerField()
    medicine_availability_rating = models.PositiveSmallIntegerField()
    cleanliness_rating = models.PositiveSmallIntegerField()
    accessibility_rating = models.PositiveSmallIntegerField()
    overall_rating = models.PositiveSmallIntegerField()
    comments = models.TextField(blank=True, default="")
    submitted_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "patient_feedback"
        ordering = ["-submitted_at"]
