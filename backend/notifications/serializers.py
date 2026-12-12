from rest_framework import serializers
from notifications.models import HealthEducationArticle, Notification, NotificationPreference, PatientFeedback


class HealthEducationArticleSerializer(serializers.ModelSerializer):
    category_label = serializers.CharField(source="get_category_display", read_only=True)
    ebira_available = serializers.BooleanField(source="ebira_translation_validated", read_only=True)
    title_ebira = serializers.SerializerMethodField()
    summary_ebira = serializers.SerializerMethodField()
    body_ebira = serializers.SerializerMethodField()

    class Meta:
        model = HealthEducationArticle
        fields = [
            "id",
            "slug",
            "category",
            "category_label",
            "title_en",
            "summary_en",
            "body_en",
            "ebira_available",
            "validated_by",
            "title_ebira",
            "summary_ebira",
            "body_ebira",
            "is_published",
            "created_at",
        ]

    def get_title_ebira(self, obj: HealthEducationArticle) -> str:
        return obj.title_ebira if obj.ebira_translation_validated else ""

    def get_summary_ebira(self, obj: HealthEducationArticle) -> str:
        return obj.summary_ebira if obj.ebira_translation_validated else ""

    def get_body_ebira(self, obj: HealthEducationArticle) -> str:
        return obj.body_ebira if obj.ebira_translation_validated else ""


class HealthEducationCreateSerializer(serializers.Serializer):
    slug = serializers.SlugField(max_length=120)
    category = serializers.ChoiceField(choices=[c[0] for c in HealthEducationArticle.CATEGORIES])
    title_en = serializers.CharField(max_length=180)
    summary_en = serializers.CharField()
    body_en = serializers.CharField()
    title_ebira = serializers.CharField(max_length=180, required=False, allow_blank=True, default="")
    summary_ebira = serializers.CharField(required=False, allow_blank=True, default="")
    body_ebira = serializers.CharField(required=False, allow_blank=True, default="")
    ebira_translation_validated = serializers.BooleanField(required=False, default=False)
    validated_by = serializers.CharField(max_length=140, required=False, allow_blank=True, default="")


class NotificationReadSerializer(serializers.ModelSerializer):
    channel_label = serializers.CharField(source="get_channel_display", read_only=True)
    status_label = serializers.CharField(source="get_delivery_status_display", read_only=True)
    patient_name = serializers.SerializerMethodField()

    class Meta:
        model = Notification
        fields = [
            "id",
            "patient",
            "patient_name",
            "channel",
            "channel_label",
            "language",
            "notification_type",
            "subject",
            "message",
            "action_url",
            "delivery_status",
            "status_label",
            "retry_count",
            "last_error",
            "sent_at",
            "read_at",
            "created_at",
        ]

    def get_patient_name(self, obj: Notification) -> str:
        return obj.patient.full_name if obj.patient else "Staff / System"


class NotificationSendSerializer(serializers.Serializer):
    patient_id = serializers.UUIDField()
    channel = serializers.ChoiceField(choices=["sms", "email", "in_app"], default="sms")
    language = serializers.ChoiceField(choices=["en", "ebira"], default="en")
    notification_type = serializers.CharField(max_length=32, default="health_reminder")
    subject = serializers.CharField(max_length=160, required=False, allow_blank=True, default="")
    message = serializers.CharField()


class PatientFeedbackCreateSerializer(serializers.Serializer):
    facility_id = serializers.UUIDField()
    is_anonymous = serializers.BooleanField(required=False, default=True)
    waiting_time_rating = serializers.IntegerField(min_value=1, max_value=5)
    staff_responsiveness_rating = serializers.IntegerField(min_value=1, max_value=5)
    medicine_availability_rating = serializers.IntegerField(min_value=1, max_value=5)
    cleanliness_rating = serializers.IntegerField(min_value=1, max_value=5)
    accessibility_rating = serializers.IntegerField(min_value=1, max_value=5)
    overall_rating = serializers.IntegerField(min_value=1, max_value=5)
    comments = serializers.CharField(required=False, allow_blank=True, default="")


class PatientFeedbackReadSerializer(serializers.ModelSerializer):
    facility_name = serializers.CharField(source="facility.name", read_only=True)

    class Meta:
        model = PatientFeedback
        fields = [
            "id",
            "facility",
            "facility_name",
            "is_anonymous",
            "waiting_time_rating",
            "staff_responsiveness_rating",
            "medicine_availability_rating",
            "cleanliness_rating",
            "accessibility_rating",
            "overall_rating",
            "comments",
            "submitted_at",
        ]
