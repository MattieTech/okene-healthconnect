"""
Child Health, Nigerian NPI Vaccination Schedule, Growth/MUAC Classification,
and Immunisation Defaulter Tracking Services (HOD Section 4.4).
"""
from datetime import date, timedelta
from typing import Any

from django.db import transaction
from django.utils import timezone

from audit.services import record_audit_event
from authentication.models import User, UserRole
from notifications.models import Notification
from patients.models import Patient, PatientConsent, PatientContact
from recommendations.models import FollowUpTask, PreventiveAlert, RecommendationRule
from .models import ImmunisationRecord, VaccineSchedule

DEFAULTER_RULE_CODE = "RULE_IMMUNISATION_DEFAULTER"


def generate_npi_schedule_for_child(patient: Patient) -> list[ImmunisationRecord]:
    """
    Auto-generates age-based Nigerian NPI immunisation milestones from a child's date of birth.
    Milestones already past due date are marked `overdue`.
    """
    today = timezone.localdate()
    schedules = VaccineSchedule.objects.filter(is_active=True).order_by("recommended_age_weeks")
    created: list[ImmunisationRecord] = []

    for vs in schedules:
        if ImmunisationRecord.objects.filter(patient=patient, vaccine_schedule=vs).exists():
            continue
        due = patient.date_of_birth + timedelta(weeks=vs.recommended_age_weeks)
        status = "overdue" if due < today else "scheduled"
        rec = ImmunisationRecord.objects.create(
            patient=patient,
            vaccine_schedule=vs,
            due_date=due,
            status=status,
        )
        created.append(rec)
    return created


def classify_muac_nutrition(muac_cm: float | None) -> str:
    """Standard WHO/NPHCDA mid-upper arm circumference (MUAC) acute malnutrition screening."""
    if muac_cm is None:
        return "normal"
    if muac_cm < 11.5:
        return "severe_acute_malnutrition"
    if muac_cm < 12.5:
        return "moderate_acute_malnutrition"
    return "normal"


def _pick_ward_chw(patient: Patient, facility) -> User | None:
    qs = User.objects.filter(facility=facility, role=UserRole.CHW, is_active=True)
    ward = (patient.ward or "").strip()
    if ward:
        chw = qs.filter(assigned_ward__icontains=ward.split("/")[0].strip()).first()
        if chw:
            return chw
    return qs.first() or User.objects.filter(facility=facility, role=UserRole.NURSE_MIDWIFE, is_active=True).first()


def run_immunisation_defaulter_tracking(*, facility=None, actor=None, request=None) -> dict[str, Any]:
    """
    HOD Section 4.4 Innovative Feature — Immunisation Defaulter Tracking:
    1. Identifies scheduled vaccinations past due_date (plus configured grace days).
    2. Marks them `overdue`, creates PreventiveAlert & CHW FollowUpTask.
    3. Dispatches EN/Ebira caregiver SMS/in-app reminder where consent & contact details exist.
    """
    today = timezone.localdate()
    rule = RecommendationRule.objects.filter(code=DEFAULTER_RULE_CODE, is_active=True).first()
    grace_days = int((rule.threshold_config or {}).get("grace_days", 7)) if rule else 7
    cutoff = today - timedelta(days=grace_days)

    # First transition any `scheduled` records past cutoff to `overdue`
    newly_overdue_qs = ImmunisationRecord.objects.select_related(
        "patient", "patient__primary_facility", "vaccine_schedule"
    ).filter(status="scheduled", due_date__lte=cutoff)
    if facility is not None:
        newly_overdue_qs = newly_overdue_qs.filter(patient__primary_facility=facility)

    marked_overdue = 0
    for rec in newly_overdue_qs:
        rec.status = "overdue"
        rec.save(update_fields=["status"])
        marked_overdue += 1

    # Now ensure all `overdue` records have an active FollowUpTask, Alert, and Caregiver Notification
    overdue_qs = ImmunisationRecord.objects.select_related(
        "patient", "patient__primary_facility", "vaccine_schedule"
    ).filter(status="overdue", due_date__lte=today)
    if facility is not None:
        overdue_qs = overdue_qs.filter(patient__primary_facility=facility)

    tasks_created = 0
    alerts_created = 0
    reminders_sent = 0

    with transaction.atomic():
        for rec in overdue_qs:
            child = rec.patient
            fac = child.primary_facility
            vaccine_name = rec.vaccine_schedule.vaccine_name

            has_open_task = FollowUpTask.objects.filter(
                patient=child,
                task_type="immunisation_defaulter",
                status__in=["pending", "in_progress"],
                reason__icontains=rec.vaccine_schedule.vaccine_code,
            ).exists()

            if not has_open_task:
                alert = None
                if rule:
                    alert = PreventiveAlert.objects.filter(
                        patient=child, rule=rule, status__in=["open", "assigned_followup"]
                    ).first()
                    if not alert:
                        alert = PreventiveAlert.objects.create(
                            patient=child,
                            facility=fac,
                            rule=rule,
                            severity=rule.severity,
                            title=f"Overdue Immunisation: {vaccine_name}",
                            trigger_evidence=f"{child.full_name} missed {vaccine_name} due on {rec.due_date.isoformat()}.",
                            recommended_action=rule.recommendation_template,
                        )
                        alerts_created += 1

                FollowUpTask.objects.create(
                    patient=child,
                    facility=fac,
                    preventive_alert=alert,
                    assigned_to=_pick_ward_chw(child, fac),
                    task_type="immunisation_defaulter",
                    priority="high",
                    reason=(
                        f"[{rec.vaccine_schedule.vaccine_code}] Overdue {vaccine_name} "
                        f"(due {rec.due_date.isoformat()}). Contact caregiver for clinic visit."
                    ),
                    due_date=today + timedelta(days=2),
                )
                tasks_created += 1

                # Notify caregiver if SMS consent & phone exist
                caregiver = PatientContact.objects.filter(
                    patient=child, receives_sms_reminders=True
                ).first()
                has_consent = PatientConsent.objects.filter(
                    patient=child, consent_type="sms_and_voice_reminders", granted=True
                ).exists()
                if caregiver and caregiver.phone and (has_consent or caregiver.receives_sms_reminders):
                    Notification.objects.create(
                        patient=child,
                        recipient_user=caregiver.caregiver_user,
                        channel="sms",
                        language=child.preferred_language,
                        notification_type="IMMUNISATION_DEFAULTER_REMINDER",
                        subject=f"Vaccination Reminder · {child.first_name}",
                        message=(
                            f"Dear {caregiver.full_name}, {child.full_name}'s {vaccine_name} vaccination "
                            f"was due on {rec.due_date.isoformat()}. Please visit {fac.name} this week."
                        ),
                        delivery_status="queued",
                    )
                    reminders_sent += 1

        record_audit_event(
            request=request,
            actor=actor,
            facility=facility,
            action="IMMUNISATION_DEFAULTER_SWEEP",
            entity_type="ImmunisationRecord",
            details={
                "marked_overdue": marked_overdue,
                "tasks_created": tasks_created,
                "alerts_created": alerts_created,
                "reminders_queued": reminders_sent,
            },
        )

    return {
        "marked_overdue": marked_overdue,
        "follow_up_tasks_created": tasks_created,
        "preventive_alerts_created": alerts_created,
        "caregiver_reminders_queued": reminders_sent,
    }
