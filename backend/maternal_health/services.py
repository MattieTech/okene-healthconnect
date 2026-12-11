"""
Maternal, Antenatal (ANC), Postnatal (PNC) & Family Planning clinical services
(HOD Section 2.1.2, 2.1.4 & 4.3).

Safety invariant: Maternal Risk Monitoring flags observable threshold triggers for
qualified clinician review and NEVER issues autonomous pregnancy complication diagnoses.
"""
from datetime import date, timedelta
from django.utils import timezone

from recommendations.models import FollowUpTask, PreventiveAlert, RecommendationRule
from .models import ANCEpisode


def calculate_edd_naegele(lmp_date: date) -> date:
    """Clinically standard Naegele's Rule: LMP + 280 days (40 weeks)."""
    return lmp_date + timedelta(days=280)


def calculate_gestational_weeks(lmp_date: date, visit_date: date) -> int:
    days = max((visit_date - lmp_date).days, 0)
    return min(max(days // 7, 1), 45)


def evaluate_anc_risk_flags(
    *,
    systolic_bp: int,
    diastolic_bp: int,
    haemoglobin_g_dl: float | None,
    urine_protein: str,
    fetal_heart_rate: int | None,
    oedema_present: bool,
    previous_caesarean: bool,
) -> tuple[list[str], str, bool]:
    """
    Evaluates ANC observations against clinician-configured thresholds.
    Returns (flags, suggested_risk_level, requires_clinician_review).
    """
    rule = RecommendationRule.objects.filter(code="RULE_ANC_ELEVATED_BP", is_active=True).first()
    sys_min = int((rule.threshold_config or {}).get("systolic_min", 140)) if rule else 140
    dia_min = int((rule.threshold_config or {}).get("diastolic_min", 90)) if rule else 90

    flags: list[str] = []
    high_risk = False
    moderate_risk = previous_caesarean

    if systolic_bp >= sys_min or diastolic_bp >= dia_min:
        flags.append(f"Elevated maternal BP ({systolic_bp}/{diastolic_bp} mmHg >= {sys_min}/{dia_min})")
        high_risk = True

    prot = (urine_protein or "negative").strip().lower()
    if prot in ("+", "++", "+++", "1+", "2+", "3+", "positive"):
        flags.append(f"Proteinuria detected ({urine_protein})")
        if prot in ("++", "+++", "2+", "3+") or high_risk:
            high_risk = True
        else:
            moderate_risk = True

    if haemoglobin_g_dl is not None:
        if haemoglobin_g_dl < 7.0:
            flags.append(f"Severe maternal anaemia screening flag (Hb {haemoglobin_g_dl} g/dL < 7.0)")
            high_risk = True
        elif haemoglobin_g_dl < 10.5:
            flags.append(f"Low haemoglobin (Hb {haemoglobin_g_dl} g/dL < 10.5)")
            moderate_risk = True

    if fetal_heart_rate is not None and (fetal_heart_rate < 110 or fetal_heart_rate > 160):
        flags.append(f"Abnormal fetal heart rate ({fetal_heart_rate} bpm outside 110–160)")
        high_risk = True

    if oedema_present:
        flags.append("Pedal / facial oedema observed")
        moderate_risk = True

    if previous_caesarean:
        flags.append("Previous Caesarean section history — hospital delivery planning advised")

    risk_level = "high" if high_risk else "moderate" if moderate_risk else "low"
    requires_review = high_risk or len(flags) > 0
    return flags, risk_level, requires_review


def trigger_maternal_risk_alert(
    *,
    episode: ANCEpisode,
    flags: list[str],
    gestational_weeks: int,
) -> PreventiveAlert | None:
    if not flags:
        return None

    rule = RecommendationRule.objects.filter(code="RULE_ANC_ELEVATED_BP", is_active=True).first()
    if not rule:
        return None

    if PreventiveAlert.objects.filter(
        patient=episode.patient, rule=rule, status__in=["open", "assigned_followup"]
    ).exists():
        return None

    alert = PreventiveAlert.objects.create(
        patient=episode.patient,
        facility=episode.facility,
        rule=rule,
        severity="critical" if episode.risk_level == "high" else "moderate",
        title=f"Maternal Risk Monitoring Flag (GA {gestational_weeks} wks)",
        trigger_evidence="; ".join(flags),
        recommended_action=rule.recommendation_template,
    )
    FollowUpTask.objects.create(
        patient=episode.patient,
        facility=episode.facility,
        preventive_alert=alert,
        task_type="missed_anc",
        priority="high",
        reason=f"Clinician review & follow-up for ANC risk flag: {flags[0]}",
        due_date=timezone.localdate(),
    )
    return alert
