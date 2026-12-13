"""
Event-driven notification dispatch, deduplication, preference/consent checks, and retry logic.
"""

from __future__ import annotations

from datetime import timedelta
from django.utils import timezone

from notifications.delivery import send_email_message, send_sms_message, send_web_push_to_user
from notifications.models import Notification, NotificationPreference
from patients.models import Patient, PatientConsent


def get_or_create_preferences(user) -> NotificationPreference:
    pref, _ = NotificationPreference.objects.get_or_create(user=user)
    return pref


def _patient_allows_external_reminders(patient: Patient | None) -> bool:
    if not patient:
        return True
    consent = (
        PatientConsent.objects.filter(
            patient=patient,
            consent_type="sms_and_voice_reminders",
        )
        .order_by("-granted_at")
        .first()
    )
    if consent is None:
        return True
    return bool(consent.granted and consent.revoked_at is None)


def dispatch_event_notification(
    *,
    notification_type: str,
    subject: str,
    message: str,
    recipient_user=None,
    patient: Patient | None = None,
    action_url: str = "",
    dedup_key: str = "",
    language: str = "en",
    send_email: bool = False,
    send_sms: bool = False,
) -> list[Notification]:
    """
    Create an in-app notification (when enabled) and optionally dispatch email/SMS
    while respecting user preferences, patient consent, and 5-minute deduplication.
    """
    if recipient_user is None and patient is not None:
        recipient_user = patient.portal_user

    if recipient_user is None and patient is None:
        return []

    now = timezone.now()
    if dedup_key:
        recent = Notification.objects.filter(
            dedup_key=dedup_key,
            created_at__gte=now - timedelta(minutes=5),
        )
        if recipient_user is not None:
            recent = recent.filter(recipient_user=recipient_user)
        if recent.exists():
            return list(recent)

    pref = get_or_create_preferences(recipient_user) if recipient_user is not None else None
    effective_lang = pref.preferred_language if pref else language
    created: list[Notification] = []

    if pref is None or pref.in_app_enabled:
        in_app = Notification.objects.create(
            patient=patient,
            recipient_user=recipient_user,
            channel="in_app",
            language=effective_lang,
            notification_type=notification_type[:32],
            subject=subject[:160],
            message=message,
            action_url=action_url[:255],
            dedup_key=f"{dedup_key}:in_app"[:120] if dedup_key else "",
            delivery_status="sent",
            sent_at=now,
        )
        created.append(in_app)

    if recipient_user is not None and notification_type in ("incoming_call", "new_message"):
        visit_id = None
        if action_url and "session=" in action_url:
            visit_id = action_url.split("session=")[-1].split("&")[0]
        send_web_push_to_user(
            recipient_user,
            title=subject or "Okene HealthConnect",
            body=message[:180],
            url=action_url or "/telehealth",
            notif_type=notification_type,
            call_id=dedup_key.split(":")[-1] if notification_type == "incoming_call" and dedup_key else None,
            visit_id=visit_id,
        )

    external_consent = _patient_allows_external_reminders(patient)
    if send_email and external_consent and (pref is None or pref.email_enabled):
        target_email = (recipient_user.email if recipient_user else "") or (patient.email if patient else "")
        if target_email and not target_email.endswith("@demo.okenehealth.ng"):
            meta = send_email_message(target_email, subject, message)
            email_notif = Notification.objects.create(
                patient=patient,
                recipient_user=recipient_user,
                channel="email",
                language=effective_lang,
                notification_type=notification_type[:32],
                subject=subject[:160],
                message=message,
                action_url=action_url[:255],
                dedup_key=f"{dedup_key}:email"[:120] if dedup_key else "",
                delivery_status=meta["status"],
                last_error="" if meta.get("delivered") else str(meta.get("detail", ""))[:500],
                sent_at=now if meta.get("delivered") else None,
            )
            created.append(email_notif)

    if send_sms and external_consent and (pref is None or pref.sms_enabled):
        target_phone = (recipient_user.phone if recipient_user else "") or (patient.phone if patient else "")
        if target_phone:
            meta = send_sms_message(target_phone, message)
            sms_notif = Notification.objects.create(
                patient=patient,
                recipient_user=recipient_user,
                channel="sms",
                language=effective_lang,
                notification_type=notification_type[:32],
                subject=subject[:160],
                message=message,
                action_url=action_url[:255],
                dedup_key=f"{dedup_key}:sms"[:120] if dedup_key else "",
                delivery_status=meta["status"],
                last_error="" if meta.get("delivered") else str(meta.get("detail", ""))[:500],
                sent_at=now if meta.get("delivered") else None,
            )
            created.append(sms_notif)

    return created


def retry_notification_delivery(notif: Notification) -> dict:
    """Retry failed or unconfigured SMS/email notification delivery."""
    if notif.channel == "in_app":
        return {"delivered": True, "status": notif.delivery_status, "provider": "in_app", "detail": "In-app already stored."}

    now = timezone.now()
    if notif.channel == "sms":
        phone = (notif.recipient_user.phone if notif.recipient_user else "") or (notif.patient.phone if notif.patient else "")
        meta = send_sms_message(phone, notif.message)
    else:
        email = (notif.recipient_user.email if notif.recipient_user else "") or (notif.patient.email if notif.patient else "")
        meta = send_email_message(email, notif.subject, notif.message)

    notif.retry_count = (notif.retry_count or 0) + 1
    notif.delivery_status = meta["status"]
    notif.last_error = "" if meta.get("delivered") else str(meta.get("detail", ""))[:500]
    if meta.get("delivered"):
        notif.sent_at = now
    notif.save(update_fields=["retry_count", "delivery_status", "last_error", "sent_at"])
    return meta
