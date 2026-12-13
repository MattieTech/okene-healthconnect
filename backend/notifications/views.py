import os
from django.db.models import Avg, Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from audit.services import record_audit_event
from facilities.models import Facility
from notifications.delivery import send_email_message, send_sms_message
from notifications.models import HealthEducationArticle, Notification, NotificationPreference, PatientFeedback, PushSubscription
from notifications.services import get_or_create_preferences, retry_notification_delivery
from notifications.serializers import (
    HealthEducationArticleSerializer,
    HealthEducationCreateSerializer,
    NotificationReadSerializer,
    NotificationSendSerializer,
    PatientFeedbackCreateSerializer,
    PatientFeedbackReadSerializer,
)
from patients.models import Patient

EDUCATION_AUTHOR_ROLES = {"chw", "nurse_midwife", "clinician", "phc_admin", "system_admin"}
NOTIFICATION_SEND_ROLES = {"chw", "nurse_midwife", "clinician", "records_officer", "pharmacist", "phc_admin"}
FEEDBACK_REPORT_ROLES = {"phc_admin", "lga_supervisor", "system_admin", "records_officer"}


class HealthEducationListAndCreateView(APIView):
    def get_permissions(self):
        if self.request.method == "GET":
            return [permissions.AllowAny()]
        return [permissions.IsAuthenticated()]

    def get(self, request):
        qs = HealthEducationArticle.objects.filter(is_published=True)
        category = request.query_params.get("category", "").strip()
        if category:
            qs = qs.filter(category=category)
        return Response(
            {
                "count": qs.count(),
                "results": HealthEducationArticleSerializer(qs, many=True).data,
            }
        )

    def post(self, request):
        if request.user.role not in EDUCATION_AUTHOR_ROLES:
            return Response({"detail": "Only clinical/PHC staff can publish education articles."}, status=status.HTTP_403_FORBIDDEN)

        ser = HealthEducationCreateSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        d = ser.validated_data

        # Enforce HOD Section 4.10: Ebira translation requires explicit validator name
        validated = bool(d["ebira_translation_validated"] and d["validated_by"].strip() and d["body_ebira"].strip())

        article = HealthEducationArticle.objects.create(
            slug=d["slug"],
            category=d["category"],
            title_en=d["title_en"],
            summary_en=d["summary_en"],
            body_en=d["body_en"],
            title_ebira=d["title_ebira"],
            summary_ebira=d["summary_ebira"],
            body_ebira=d["body_ebira"],
            ebira_translation_validated=validated,
            validated_by=d["validated_by"] if validated else "",
            is_published=True,
        )
        return Response(HealthEducationArticleSerializer(article).data, status=status.HTTP_201_CREATED)


class NotificationInboxView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user = request.user
        if user.role == "patient":
            qs = Notification.objects.filter(
                Q(recipient_user=user) | Q(recipient_user__isnull=True, patient__portal_user=user)
            ).select_related("patient")
        elif user.role in {"lga_supervisor", "system_admin"}:
            qs = Notification.objects.filter(
                Q(recipient_user=user) | Q(recipient_user__isnull=True)
            ).select_related("patient")
        else:
            qs = Notification.objects.filter(
                Q(recipient_user=user) | Q(recipient_user__isnull=True, patient__primary_facility_id=user.facility_id)
            ).select_related("patient")

        return Response(
            {
                "unread_count": qs.exclude(delivery_status="read").count(),
                "results": NotificationReadSerializer(qs[:50], many=True).data,
            }
        )


class NotificationSendView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        if request.user.role not in NOTIFICATION_SEND_ROLES or not request.user.facility_id:
            return Response({"detail": "Role cannot dispatch patient notifications."}, status=status.HTTP_403_FORBIDDEN)

        ser = NotificationSendSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        d = ser.validated_data

        patient = get_object_or_404(Patient, id=d["patient_id"], primary_facility_id=request.user.facility_id)
        subject = d["subject"] or "Okene HealthConnect Reminder"

        if d["channel"] == "sms":
            dispatch_meta = send_sms_message(patient.phone, d["message"])
        elif d["channel"] == "email":
            dispatch_meta = send_email_message(patient.email, subject, d["message"])
        else:
            dispatch_meta = {"delivered": True, "status": "sent", "provider": "in_app"}

        notif = Notification.objects.create(
            patient=patient,
            recipient_user=patient.portal_user,
            channel=d["channel"],
            language=d["language"],
            notification_type=d["notification_type"],
            subject=subject,
            message=d["message"],
            delivery_status=dispatch_meta["status"],
            sent_at=timezone.now() if dispatch_meta["status"] == "sent" else None,
        )

        record_audit_event(
            actor=request.user,
            action="NOTIFICATION_DISPATCHED",
            entity_type="Notification",
            entity_id=str(notif.id),
            request=request,
            details={
                "channel": notif.channel,
                "language": notif.language,
                "provider": dispatch_meta.get("provider", ""),
                "patient_number": patient.patient_number,
            },
        )
        data = NotificationReadSerializer(notif).data
        data["provider"] = dispatch_meta.get("provider", "")
        return Response(data, status=status.HTTP_201_CREATED)


class NotificationMarkReadView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        notif = get_object_or_404(Notification, id=pk)
        user = request.user
        allowed = (
            notif.recipient_user_id == user.id
            or (notif.patient_id and notif.patient.portal_user_id == user.id)
            or (user.facility_id and notif.patient_id and notif.patient.primary_facility_id == user.facility_id)
        )
        if not allowed:
            return Response({"detail": "Cannot modify this notification."}, status=status.HTTP_403_FORBIDDEN)

        notif.delivery_status = "read"
        notif.read_at = timezone.now()
        notif.save(update_fields=["delivery_status", "read_at"])
        return Response(NotificationReadSerializer(notif).data)


class NotificationMarkAllReadView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        user = request.user
        now = timezone.now()
        if user.role == "patient":
            qs = Notification.objects.filter(Q(recipient_user=user) | Q(recipient_user__isnull=True, patient__portal_user=user))
        else:
            qs = Notification.objects.filter(recipient_user=user)
        updated = qs.exclude(delivery_status="read").update(delivery_status="read", read_at=now)
        return Response({"marked_read": updated})


class NotificationRetryView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        notif = get_object_or_404(Notification, id=pk)
        user = request.user
        allowed = (
            notif.recipient_user_id == user.id
            or (user.facility_id and notif.patient_id and notif.patient.primary_facility_id == user.facility_id)
            or user.role in {"system_admin", "phc_admin"}
        )
        if not allowed:
            return Response({"detail": "Cannot retry this notification."}, status=status.HTTP_403_FORBIDDEN)
        meta = retry_notification_delivery(notif)
        data = NotificationReadSerializer(notif).data
        data["provider"] = meta.get("provider", "")
        return Response(data)


class NotificationPreferenceView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        pref = get_or_create_preferences(request.user)
        return Response(
            {
                "in_app_enabled": pref.in_app_enabled,
                "email_enabled": pref.email_enabled,
                "sms_enabled": pref.sms_enabled,
                "preferred_language": pref.preferred_language,
                "updated_at": pref.updated_at.isoformat(),
            }
        )

    def patch(self, request):
        pref = get_or_create_preferences(request.user)
        for field in ("in_app_enabled", "email_enabled", "sms_enabled"):
            if field in request.data:
                setattr(pref, field, bool(request.data[field]))
        if "preferred_language" in request.data and request.data["preferred_language"] in ("en", "ebira"):
            pref.preferred_language = request.data["preferred_language"]
        pref.save()
        return Response(
            {
                "in_app_enabled": pref.in_app_enabled,
                "email_enabled": pref.email_enabled,
                "sms_enabled": pref.sms_enabled,
                "preferred_language": pref.preferred_language,
                "updated_at": pref.updated_at.isoformat(),
            }
        )


class PushVapidKeyView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        return Response({"public_key": os.getenv("VAPID_PUBLIC_KEY", "").strip()})


class PushSubscribeView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        endpoint = str(request.data.get("endpoint", "")).strip()
        keys = request.data.get("keys") or {}
        p256dh = str(keys.get("p256dh", "")).strip()
        auth = str(keys.get("auth", "")).strip()
        if not endpoint or not p256dh or not auth:
            return Response({"detail": "Invalid push subscription payload."}, status=status.HTTP_400_BAD_REQUEST)

        PushSubscription.objects.update_or_create(
            endpoint=endpoint,
            defaults={"user": request.user, "p256dh": p256dh, "auth": auth},
        )
        return Response({"subscribed": True}, status=status.HTTP_201_CREATED)


class PatientFeedbackListAndCreateView(APIView):
    def get_permissions(self):
        if self.request.method == "POST":
            return [permissions.AllowAny()]
        return [permissions.IsAuthenticated()]

    def get(self, request):
        if request.user.role not in FEEDBACK_REPORT_ROLES:
            return Response({"detail": "Role cannot view facility feedback reports."}, status=status.HTTP_403_FORBIDDEN)

        if request.user.role in {"lga_supervisor", "system_admin"}:
            qs = PatientFeedback.objects.select_related("facility").all()
        else:
            if not request.user.facility_id:
                return Response({"detail": "Facility assignment required."}, status=status.HTTP_403_FORBIDDEN)
            qs = PatientFeedback.objects.filter(facility_id=request.user.facility_id).select_related("facility")

        agg = qs.aggregate(
            avg_waiting=Avg("waiting_time_rating"),
            avg_staff=Avg("staff_responsiveness_rating"),
            avg_medicine=Avg("medicine_availability_rating"),
            avg_cleanliness=Avg("cleanliness_rating"),
            avg_accessibility=Avg("accessibility_rating"),
            avg_overall=Avg("overall_rating"),
        )
        return Response(
            {
                "total_responses": qs.count(),
                "averages": {
                    "waiting_time": round(agg["avg_waiting"] or 0, 2),
                    "staff_responsiveness": round(agg["avg_staff"] or 0, 2),
                    "medicine_availability": round(agg["avg_medicine"] or 0, 2),
                    "cleanliness": round(agg["avg_cleanliness"] or 0, 2),
                    "accessibility": round(agg["avg_accessibility"] or 0, 2),
                    "overall": round(agg["avg_overall"] or 0, 2),
                },
                "results": PatientFeedbackReadSerializer(qs[:40], many=True).data,
            }
        )

    def post(self, request):
        ser = PatientFeedbackCreateSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        d = ser.validated_data

        facility = get_object_or_404(Facility, id=d["facility_id"], is_active=True)
        patient = None
        if not d["is_anonymous"] and request.user.is_authenticated and request.user.role == "patient":
            patient = Patient.objects.filter(portal_user=request.user).first()

        entry = PatientFeedback.objects.create(
            facility=facility,
            patient=patient,
            is_anonymous=d["is_anonymous"] or (patient is None),
            waiting_time_rating=d["waiting_time_rating"],
            staff_responsiveness_rating=d["staff_responsiveness_rating"],
            medicine_availability_rating=d["medicine_availability_rating"],
            cleanliness_rating=d["cleanliness_rating"],
            accessibility_rating=d["accessibility_rating"],
            overall_rating=d["overall_rating"],
            comments=d["comments"],
        )
        return Response(PatientFeedbackReadSerializer(entry).data, status=status.HTTP_201_CREATED)
