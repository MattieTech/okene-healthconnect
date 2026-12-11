"""
Smart appointment & queue engine (HOD Section 2.3A and 4.2).

- Triage-aware queue ordering: emergency -> vulnerable/high-risk -> scheduled -> routine walk-in,
  then first-come-first-served by arrival (check-in) time.
- Facility capability checks so services are never booked where a PHC cannot provide them.
- Waiting-time and consultation-time statistics computed from real timestamps.
- End-of-day missed-appointment detection that feeds follow-up tasks and the rule-based alert engine.
"""
from datetime import date, timedelta
from typing import Any

from django.db import transaction
from django.utils import timezone

from audit.services import record_audit_event
from authentication.models import User, UserRole
from notifications.models import Notification
from patients.models import PatientConsent
from recommendations.models import FollowUpTask, PreventiveAlert, RecommendationRule
from .models import Appointment

PRIORITY_RANK: dict[str, int] = {"emergency": 0, "vulnerable": 1, "scheduled": 2, "walk_in": 3}
ACTIVE_STATUSES = ("scheduled", "checked_in", "triaged", "in_consultation")
WAITING_STATUSES = ("checked_in", "triaged")
MISSED_RULE_CODE = "RULE_MISSED_APPOINTMENTS_2PLUS"


def facility_supports_service(facility, service) -> bool:
    capability = (service.requires_capability or "").strip()
    if not capability:
        return True
    return bool(getattr(facility, capability, False))


def _queue_sort_key(apt: Appointment):
    arrival = apt.checked_in_at or apt.created_at
    return (PRIORITY_RANK.get(apt.priority_tier, 9), arrival)


def ordered_waiting_queue(facility, day: date) -> list[Appointment]:
    qs = Appointment.objects.select_related("patient", "service", "facility", "assigned_clinician").filter(
        facility=facility, scheduled_date=day, status__in=WAITING_STATUSES
    )
    return sorted(qs, key=_queue_sort_key)


def queue_positions(facility, day: date) -> dict[str, int]:
    return {str(apt.id): idx + 1 for idx, apt in enumerate(ordered_waiting_queue(facility, day))}


def minutes_since(moment) -> float | None:
    if not moment:
        return None
    return round(max((timezone.now() - moment).total_seconds() / 60.0, 0.0), 1)


def compute_queue_stats(facility, day: date) -> dict[str, Any]:
    day_qs = Appointment.objects.filter(facility=facility, scheduled_date=day)
    counts = {status: day_qs.filter(status=status).count() for status, _ in Appointment.STATUS_CHOICES}

    waits = [a.waiting_minutes for a in day_qs.exclude(consultation_started_at__isnull=True) if a.waiting_minutes is not None]
    consults = [
        a.consultation_minutes for a in day_qs.filter(status="completed") if a.consultation_minutes is not None
    ]
    current_waits = [
        minutes_since(a.checked_in_at) for a in day_qs.filter(status__in=WAITING_STATUSES) if a.checked_in_at
    ]

    return {
        "total_booked": day_qs.count(),
        "waiting": counts.get("checked_in", 0) + counts.get("triaged", 0),
        "in_consultation": counts.get("in_consultation", 0),
        "expected_arrivals": counts.get("scheduled", 0),
        "completed": counts.get("completed", 0),
        "missed": counts.get("missed", 0),
        "cancelled": counts.get("cancelled", 0),
        "rescheduled": counts.get("rescheduled", 0),
        "average_wait_minutes": round(sum(waits) / len(waits), 1) if waits else None,
        "average_consultation_minutes": round(sum(consults) / len(consults), 1) if consults else None,
        "longest_current_wait_minutes": max(current_waits) if current_waits else None,
        "measured_wait_samples": len(waits),
    }


def queue_appointment_notification(*, appointment: Appointment, event_type: str, message_en: str, message_ebira: str = "") -> None:
    patient = appointment.patient
    lang = patient.preferred_language if patient.preferred_language in ("en", "ebira") else "en"
    body = message_ebira if (lang == "ebira" and message_ebira) else message_en
    has_sms_consent = PatientConsent.objects.filter(
        patient=patient, consent_type="sms_and_voice_reminders", granted=True
    ).exists()
    channel = "sms" if (has_sms_consent and patient.phone) else "in_app"
    Notification.objects.create(
        patient=patient,
        recipient_user=patient.portal_user,
        channel=channel,
        language=lang,
        notification_type=event_type,
        subject=f"Okene HealthConnect · {appointment.service.name}",
        message=body,
        delivery_status="sent" if channel == "in_app" else "queued",
        sent_at=timezone.now() if channel == "in_app" else None,
    )


def find_conflicting_booking(*, patient, service, scheduled_date, exclude_id=None):
    qs = Appointment.objects.filter(
        patient=patient, service=service, scheduled_date=scheduled_date, status__in=ACTIVE_STATUSES
    )
    if exclude_id:
        qs = qs.exclude(pk=exclude_id)
    return qs.first()


def _pick_follow_up_owner(appointment: Appointment) -> User | None:
    """Prefer the CHW covering the patient's ward, then any CHW at the facility, then a nurse/midwife."""
    base = User.objects.filter(facility=appointment.facility, is_active=True)
    ward = (appointment.patient.ward or "").strip()
    if ward:
        chw = base.filter(role=UserRole.CHW, assigned_ward__icontains=ward.split("/")[0].strip()).first()
        if chw:
            return chw
    return base.filter(role=UserRole.CHW).first() or base.filter(role=UserRole.NURSE_MIDWIFE).first()


def mark_missed_appointments(*, as_of: date | None = None, facility=None, actor=None, request=None) -> dict[str, Any]:
    """
    Transitions every still-`scheduled` appointment dated before `as_of` to `missed`,
    creates a follow-up task for each, and raises a preventive alert when a patient reaches
    the configured missed-visit threshold (rule RULE_MISSED_APPOINTMENTS_2PLUS).
    """
    cutoff = as_of or timezone.localdate()
    rule = RecommendationRule.objects.filter(code=MISSED_RULE_CODE, is_active=True).first()
    threshold = int((rule.threshold_config or {}).get("missed_threshold", 2)) if rule else 2

    qs = Appointment.objects.select_related("patient", "service", "facility").filter(
        status="scheduled", scheduled_date__lt=cutoff
    )
    if facility is not None:
        qs = qs.filter(facility=facility)

    marked = 0
    tasks_created = 0
    alerts_created = 0

    with transaction.atomic():
        for apt in qs:
            apt.status = "missed"
            apt.save(update_fields=["status", "updated_at"])
            marked += 1

            queue_appointment_notification(
                appointment=apt,
                event_type="APPOINTMENT_MISSED",
                message_en=(
                    f"We missed you at {apt.facility.name} for your {apt.service.name} visit on "
                    f"{apt.scheduled_date.isoformat()}. Please rebook or visit the clinic for care."
                ),
                message_ebira=(
                    f"A ma ri wu {apt.facility.name} nyi {apt.service.name} ({apt.scheduled_date.isoformat()}). "
                    "Wa PHC Okene ko rebook appointment wu."
                ),
            )

            FollowUpTask.objects.create(
                patient=apt.patient,
                facility=apt.facility,
                assigned_to=_pick_follow_up_owner(apt),
                task_type="missed_anc" if apt.service.category == "anc" else "missed_appointment",
                priority="high" if apt.service.category in ("anc", "immunisation") else "normal",
                reason=(
                    f"Missed {apt.service.name} appointment scheduled for {apt.scheduled_date.isoformat()}. "
                    "Contact patient/caregiver to reschedule."
                ),
                due_date=cutoff + timedelta(days=2),
            )
            tasks_created += 1

            total_missed = Appointment.objects.filter(patient=apt.patient, status="missed").count()
            if rule and total_missed >= threshold:
                already_open = PreventiveAlert.objects.filter(
                    patient=apt.patient, rule=rule, status__in=["open", "assigned_followup"]
                ).exists()
                if not already_open:
                    PreventiveAlert.objects.create(
                        patient=apt.patient,
                        facility=apt.facility,
                        rule=rule,
                        severity=rule.severity,
                        title=f"Repeated missed appointments ({total_missed})",
                        trigger_evidence=(
                            f"Patient has {total_missed} missed appointments; most recent: "
                            f"{apt.service.name} on {apt.scheduled_date.isoformat()}."
                        ),
                        recommended_action=rule.recommendation_template,
                    )
                    alerts_created += 1

        record_audit_event(
            request=request,
            actor=actor,
            facility=facility,
            action="MISSED_APPOINTMENTS_PROCESSED",
            entity_type="Appointment",
            details={
                "cutoff": cutoff.isoformat(),
                "marked_missed": marked,
                "follow_up_tasks": tasks_created,
                "alerts": alerts_created,
            },
        )

    return {
        "cutoff_date": cutoff.isoformat(),
        "marked_missed": marked,
        "follow_up_tasks_created": tasks_created,
        "preventive_alerts_created": alerts_created,
    }
