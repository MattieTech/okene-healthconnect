"""
GSM SMS (Termii / Africa's Talking) and SMTP Email delivery adapter for Okene HealthConnect.
Uses Python standard library (`urllib`) and Django `send_mail` with safe fallback when credentials
are not yet configured.
"""

from __future__ import annotations

import json
import logging
import os
import urllib.error
import urllib.parse
import urllib.request
from django.conf import settings
from django.core.mail import send_mail

logger = logging.getLogger(__name__)


def _normalize_msisdn_for_gateway(phone: str) -> str:
    digits = "".join(ch for ch in (phone or "") if ch.isdigit())
    if digits.startswith("0") and len(digits) == 11:
        return "234" + digits[1:]
    if digits.startswith("234") and len(digits) == 13:
        return digits
    return digits


def send_sms_message(phone: str, message: str) -> dict:
    provider = os.getenv("SMS_PROVIDER", "").strip().lower()
    to_number = _normalize_msisdn_for_gateway(phone)
    if not to_number:
        return {"delivered": False, "status": "failed", "provider": provider or "none", "detail": "Missing phone number."}

    if provider == "termii":
        api_key = os.getenv("TERMII_API_KEY", "").strip()
        sender_id = os.getenv("TERMII_SENDER_ID", "OkenePHC").strip()
        channel = os.getenv("TERMII_CHANNEL", "generic").strip()
        if not api_key:
            return {"delivered": False, "status": "queued", "provider": "termii_unconfigured", "detail": "TERMII_API_KEY not set."}

        payload = json.dumps(
            {
                "to": to_number,
                "from": sender_id,
                "sms": message,
                "type": "plain",
                "channel": channel,
                "api_key": api_key,
            }
        ).encode("utf-8")
        req = urllib.request.Request(
            "https://api.ng.termii.com/api/sms/send",
            data=payload,
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=10) as resp:
                return {"delivered": 200 <= resp.status < 300, "status": "sent", "provider": "termii", "detail": "Dispatched via Termii."}
        except (urllib.error.URLError, TimeoutError, OSError) as exc:
            logger.warning("Termii SMS dispatch failed: %s", exc)
            return {"delivered": False, "status": "failed", "provider": "termii", "detail": str(exc)}

    if provider == "africastalking":
        username = os.getenv("AT_USERNAME", "").strip()
        api_key = os.getenv("AT_API_KEY", "").strip()
        sender_id = os.getenv("AT_SENDER_ID", "").strip()
        if not username or not api_key:
            return {"delivered": False, "status": "queued", "provider": "at_unconfigured", "detail": "AT_USERNAME/AT_API_KEY not set."}

        form_data: dict[str, str] = {
            "username": username,
            "to": f"+{to_number}",
            "message": message,
        }
        if sender_id:
            form_data["from"] = sender_id
        encoded = urllib.parse.urlencode(form_data).encode("utf-8")
        req = urllib.request.Request(
            "https://api.africastalking.com/version1/messaging",
            data=encoded,
            headers={
                "Accept": "application/json",
                "Content-Type": "application/x-www-form-urlencoded",
                "apiKey": api_key,
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=10) as resp:
                return {"delivered": 200 <= resp.status < 300, "status": "sent", "provider": "africastalking", "detail": "Dispatched via Africa's Talking."}
        except (urllib.error.URLError, TimeoutError, OSError) as exc:
            logger.warning("Africa's Talking SMS dispatch failed: %s", exc)
            return {"delivered": False, "status": "failed", "provider": "africastalking", "detail": str(exc)}

    if provider == "brevo":
        api_key = os.getenv("BREVO_API_KEY", "").strip()
        sender = os.getenv("BREVO_SMS_SENDER", "OkenePHC").strip()
        if not api_key:
            return {"delivered": False, "status": "queued", "provider": "brevo_unconfigured", "detail": "BREVO_API_KEY not set."}
        payload = json.dumps(
            {
                "sender": sender[:11],
                "recipient": f"+{to_number}",
                "content": message,
                "type": "transactional",
            }
        ).encode("utf-8")
        req = urllib.request.Request(
            "https://api.brevo.com/v3/transactionalSMS/sms",
            data=payload,
            headers={
                "Content-Type": "application/json",
                "Accept": "application/json",
                "api-key": api_key,
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=10) as resp:
                return {"delivered": 200 <= resp.status < 300, "status": "sent", "provider": "brevo_sms", "detail": "Dispatched via Brevo SMS."}
        except (urllib.error.URLError, TimeoutError, OSError) as exc:
            logger.warning("Brevo SMS dispatch failed: %s", exc)
            return {"delivered": False, "status": "failed", "provider": "brevo_sms", "detail": str(exc)}

    logger.warning("SMS provider not configured (SMS_PROVIDER=%r); SMS to +%s not sent.", provider, to_number)
    return {
        "delivered": False,
        "status": "not_configured",
        "provider": "unconfigured",
        "detail": "SMS gateway not configured. Set SMS_PROVIDER (termii, africastalking, or brevo) and API credentials.",
    }


def send_email_message(email: str, subject: str, message: str) -> dict:
    if not email or not email.strip():
        return {"delivered": False, "status": "failed", "provider": "smtp", "detail": "Recipient has no email address."}

    brevo_key = os.getenv("BREVO_API_KEY", "").strip()
    from_email = getattr(settings, "DEFAULT_FROM_EMAIL", "Okene HealthConnect <no-reply@okenehealth.ng>")
    sender_email = from_email.split("<")[-1].rstrip(">").strip() if "<" in from_email else from_email
    sender_name = from_email.split("<")[0].strip() if "<" in from_email else "Okene HealthConnect"

    if brevo_key and not os.getenv("EMAIL_HOST", "").strip():
        payload = json.dumps(
            {
                "sender": {"name": sender_name or "Okene HealthConnect", "email": sender_email},
                "to": [{"email": email.strip()}],
                "subject": subject or "Okene HealthConnect Reminder",
                "textContent": message,
            }
        ).encode("utf-8")
        req = urllib.request.Request(
            "https://api.brevo.com/v3/smtp/email",
            data=payload,
            headers={
                "Content-Type": "application/json",
                "Accept": "application/json",
                "api-key": brevo_key,
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=10) as resp:
                return {"delivered": 200 <= resp.status < 300, "status": "sent", "provider": "brevo_api", "detail": "Dispatched via Brevo Email API."}
        except (urllib.error.URLError, TimeoutError, OSError) as exc:
            logger.warning("Brevo Email API failed: %s", exc)
            return {"delivered": False, "status": "failed", "provider": "brevo_api", "detail": str(exc)}

    email_backend = getattr(settings, "EMAIL_BACKEND", "")
    email_host = getattr(settings, "EMAIL_HOST", "") or os.getenv("EMAIL_HOST", "").strip()
    if not email_host and email_backend.endswith("console.EmailBackend"):
        logger.warning("Email provider not configured (EMAIL_HOST/BREVO_API_KEY unset); email to %s not sent.", email)
        return {
            "delivered": False,
            "status": "not_configured",
            "provider": "unconfigured",
            "detail": "Email provider not configured. Set EMAIL_HOST/EMAIL_HOST_USER/EMAIL_HOST_PASSWORD or BREVO_API_KEY.",
        }

    try:
        send_mail(
            subject=subject or "Okene HealthConnect Reminder",
            message=message,
            from_email=from_email,
            recipient_list=[email.strip()],
            fail_silently=False,
        )
        return {"delivered": True, "status": "sent", "provider": "smtp", "detail": "Dispatched via SMTP."}
    except Exception as exc:
        logger.warning("SMTP dispatch failed: %s", exc)
        return {"delivered": False, "status": "failed", "provider": "smtp", "detail": str(exc)}


def send_web_push_to_user(
    user,
    *,
    title: str,
    body: str,
    url: str = "/telehealth",
    notif_type: str = "notification",
    call_id: str | None = None,
    visit_id: str | None = None,
) -> int:
    """
    Dispatch a VAPID Web Push notification to all registered browser/PWA endpoints for `user`.
    Requires `pywebpush` and `VAPID_PUBLIC_KEY` + `VAPID_PRIVATE_KEY` in environment.
    """
    vapid_private = os.getenv("VAPID_PRIVATE_KEY", "").strip()
    vapid_public = os.getenv("VAPID_PUBLIC_KEY", "").strip()
    vapid_email = os.getenv("DEFAULT_FROM_EMAIL", "mailto:no-reply@okenehealth.ng").strip()
    if "<" in vapid_email:
        vapid_email = "mailto:" + vapid_email.split("<")[-1].rstrip(">").strip()
    elif not vapid_email.startswith("mailto:"):
        vapid_email = f"mailto:{vapid_email}"

    if not vapid_private or not vapid_public or not user:
        return 0

    try:
        from pywebpush import WebPushException, webpush  # type: ignore
    except ImportError:
        return 0

    from notifications.models import PushSubscription

    subs = list(PushSubscription.objects.filter(user=user))
    if not subs:
        return 0

    payload = json.dumps(
        {
            "title": title,
            "body": body,
            "url": url,
            "type": notif_type,
            "callId": call_id,
            "visitId": visit_id,
        }
    )
    sent_count = 0
    for sub in subs:
        try:
            webpush(
                subscription_info={
                    "endpoint": sub.endpoint,
                    "keys": {"p256dh": sub.p256dh, "auth": sub.auth},
                },
                data=payload,
                vapid_private_key=vapid_private,
                vapid_claims={"sub": vapid_email},
                ttl=60 if notif_type == "incoming_call" else 86400,
            )
            sent_count += 1
        except WebPushException as exc:
            status_code = getattr(getattr(exc, "response", None), "status_code", None)
            if status_code in (404, 410):
                sub.delete()
            else:
                logger.warning("Web push failed for user %s: %s", user.id, exc)
        except Exception as exc:
            logger.warning("Unexpected web push error: %s", exc)
    return sent_count
