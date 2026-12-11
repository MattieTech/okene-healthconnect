"""
Clinical consultation, vital-sign threshold evaluation, and chronic disease longitudinal
monitoring services (HOD Section 4.5 & 5.1).

Safety invariant: Threshold checks flag observations requiring clinician review and NEVER
issue autonomous medical diagnoses or replace qualified healthcare professionals.
"""
from typing import Any

from django.db import transaction
from django.utils import timezone

from patients.models import MedicalHistory, Patient
from recommendations.models import FollowUpTask, PreventiveAlert, RecommendationRule
from .models import Diagnosis, Visit, VitalSign


def generate_visit_number(year: int | None = None) -> str:
    target_year = year or timezone.now().year
    prefix = f"VST-OKN-{target_year}-"
    with transaction.atomic():
        latest = (
            Visit.objects.select_for_update()
            .filter(visit_number__startswith=prefix)
            .order_by("-visit_number")
            .values_list("visit_number", flat=True)
            .first()
        )
        next_seq = 1
        if latest:
            try:
                next_seq = int(latest.split("-")[-1]) + 1
            except ValueError:
                next_seq = Visit.objects.filter(visit_number__startswith=prefix).count() + 1
        return f"{prefix}{next_seq:05d}"


def evaluate_vital_sign_flags(vital: VitalSign) -> list[str]:
    """Evaluates recorded vital signs against approved primary care clinical review thresholds."""
    flags: list[str] = []

    htn_rule = RecommendationRule.objects.filter(code="RULE_CHRONIC_HTN_UNCONTROLLED", is_active=True).first()
    sys_thresh = int((htn_rule.threshold_config or {}).get("systolic_min", 140)) if htn_rule else 140
    dia_thresh = int((htn_rule.threshold_config or {}).get("diastolic_min", 90)) if htn_rule else 90

    if vital.systolic_bp is not None and vital.diastolic_bp is not None:
        if vital.systolic_bp >= sys_thresh or vital.diastolic_bp >= dia_thresh:
            flags.append(f"Elevated BP ({vital.systolic_bp}/{vital.diastolic_bp} mmHg >= {sys_thresh}/{dia_thresh})")
        elif vital.systolic_bp < 90 or vital.diastolic_bp < 60:
            flags.append(f"Low BP ({vital.systolic_bp}/{vital.diastolic_bp} mmHg)")

    if vital.temperature_c is not None:
        temp = float(vital.temperature_c)
        if temp >= 38.0:
            flags.append(f"Pyrexia / Fever ({temp}°C >= 38.0°C)")
        elif temp < 35.5:
            flags.append(f"Hypothermia ({temp}°C < 35.5°C)")

    if vital.pulse_bpm is not None:
        if vital.pulse_bpm > 110:
            flags.append(f"Tachycardia ({vital.pulse_bpm} bpm)")
        elif vital.pulse_bpm < 50:
            flags.append(f"Bradycardia ({vital.pulse_bpm} bpm)")

    if vital.respiratory_rate is not None and (vital.respiratory_rate > 24 or vital.respiratory_rate < 12):
        flags.append(f"Abnormal respiratory rate ({vital.respiratory_rate} /min)")

    if vital.spo2_pct is not None and vital.spo2_pct < 94:
        flags.append(f"Low oxygen saturation (SpO2 {vital.spo2_pct}% < 94%)")

    if vital.blood_glucose_mmol is not None:
        glu = float(vital.blood_glucose_mmol)
        ctx = (vital.glucose_context or "random").lower()
        if (ctx == "fasting" and glu >= 7.0) or (ctx != "fasting" and glu >= 11.1):
            flags.append(f"Elevated {ctx} glucose ({glu} mmol/L)")
        elif glu < 3.9:
            flags.append(f"Hypoglycaemia alert ({glu} mmol/L < 3.9)")

    return flags


def trigger_chronic_monitoring_alerts(
    *,
    patient: Patient,
    facility,
    vital: VitalSign,
    flags: list[str],
    newly_added_categories: set[str] | None = None,
) -> list[PreventiveAlert]:
    """
    Creates rule-based preventive review alerts when abnormal BP or glucose readings occur
    in patients with Hypertension or Diabetes (HOD Section 4.5 & 5.1).
    """
    created: list[PreventiveAlert] = []
    if not flags:
        return created

    existing_cats = set(
        Diagnosis.objects.filter(
            patient=patient, disease_category__in=["hypertension", "diabetes"]
        ).values_list("disease_category", flat=True)
    )
    has_htn_history = MedicalHistory.objects.filter(
        patient=patient, condition_name__icontains="hypertension", status="active"
    ).exists()
    has_dm_history = MedicalHistory.objects.filter(
        patient=patient, condition_name__icontains="diabet", status="active"
    ).exists()

    all_cats = existing_cats | (newly_added_categories or set())
    if has_htn_history:
        all_cats.add("hypertension")
    if has_dm_history:
        all_cats.add("diabetes")

    bp_elevated = any("Elevated BP" in f for f in flags)
    glu_elevated = any("Elevated" in f and "glucose" in f for f in flags)

    if bp_elevated and "hypertension" in all_cats:
        rule = RecommendationRule.objects.filter(code="RULE_CHRONIC_HTN_UNCONTROLLED", is_active=True).first()
        if rule and not PreventiveAlert.objects.filter(
            patient=patient, rule=rule, status__in=["open", "assigned_followup"]
        ).exists():
            alert = PreventiveAlert.objects.create(
                patient=patient,
                facility=facility,
                rule=rule,
                severity=rule.severity,
                title=f"Uncontrolled Hypertension Reading ({vital.systolic_bp}/{vital.diastolic_bp} mmHg)",
                trigger_evidence="; ".join(flags),
                recommended_action=rule.recommendation_template,
            )
            FollowUpTask.objects.create(
                patient=patient,
                facility=facility,
                preventive_alert=alert,
                task_type="chronic_disease_review",
                priority="high",
                reason=f"Clinician review required for BP {vital.systolic_bp}/{vital.diastolic_bp} mmHg.",
                due_date=timezone.localdate(),
            )
            created.append(alert)

    if glu_elevated and "diabetes" in all_cats:
        rule, _ = RecommendationRule.objects.get_or_create(
            code="RULE_CHRONIC_DM_UNCONTROLLED",
            defaults={
                "name": "Elevated Blood Glucose in Diabetes Registry",
                "category": "chronic_ncd",
                "severity": "high",
                "threshold_config": {"fasting_mmol_min": 7.0, "random_mmol_min": 11.1},
                "recommendation_template": (
                    "Diabetes patient recorded elevated blood glucose reading. "
                    "Clinician review of medication adherence and glycaemic control recommended."
                ),
            },
        )
        if rule.is_active and not PreventiveAlert.objects.filter(
            patient=patient, rule=rule, status__in=["open", "assigned_followup"]
        ).exists():
            alert = PreventiveAlert.objects.create(
                patient=patient,
                facility=facility,
                rule=rule,
                severity=rule.severity,
                title=f"Elevated Blood Glucose ({vital.blood_glucose_mmol} mmol/L)",
                trigger_evidence="; ".join(flags),
                recommended_action=rule.recommendation_template,
            )
            created.append(alert)

    return created


def build_chronic_monitoring_summary(patient: Patient, *, include_restricted: bool = False) -> dict[str, Any]:
    """Builds longitudinal BP, glucose, weight/BMI, and adherence data for HOD Section 4.5."""
    today = timezone.localdate()
    vitals_qs = VitalSign.objects.filter(patient=patient).order_by("recorded_at")
    bp_series = []
    glucose_series = []
    weight_series = []

    for vs in vitals_qs:
        ts_label = vs.recorded_at.date().isoformat()
        if vs.systolic_bp is not None and vs.diastolic_bp is not None:
            bp_series.append(
                {
                    "date": ts_label,
                    "recorded_at": vs.recorded_at.isoformat(),
                    "systolic_bp": vs.systolic_bp,
                    "diastolic_bp": vs.diastolic_bp,
                    "is_abnormal": vs.is_abnormal,
                }
            )
        if vs.blood_glucose_mmol is not None:
            glucose_series.append(
                {
                    "date": ts_label,
                    "recorded_at": vs.recorded_at.isoformat(),
                    "glucose_mmol": float(vs.blood_glucose_mmol),
                    "context": vs.glucose_context or "random",
                    "is_abnormal": vs.is_abnormal,
                }
            )
        if vs.weight_kg is not None:
            bmi = None
            if vs.height_cm and float(vs.height_cm) > 0:
                h_m = float(vs.height_cm) / 100.0
                bmi = round(float(vs.weight_kg) / (h_m * h_m), 1)
            weight_series.append(
                {
                    "date": ts_label,
                    "weight_kg": float(vs.weight_kg),
                    "height_cm": float(vs.height_cm) if vs.height_cm else None,
                    "bmi": bmi,
                }
            )

    diags_qs = Diagnosis.objects.select_related("diagnosed_by", "visit").filter(patient=patient)
    if not include_restricted:
        diags_qs = diags_qs.exclude(sensitivity_level="restricted")

    chronic_diagnoses = []
    overdue_review = False
    for d in diags_qs.order_by("-created_at"):
        is_overdue = bool(d.next_review_date and d.next_review_date < today)
        if is_overdue and d.is_chronic_enrolled:
            overdue_review = True
        chronic_diagnoses.append(
            {
                "id": str(d.id),
                "disease_category": d.disease_category,
                "category_label": d.get_disease_category_display(),
                "icd_code": d.icd_code,
                "title": d.title,
                "certainty": d.certainty,
                "is_chronic_enrolled": d.is_chronic_enrolled,
                "medication_adherence": d.medication_adherence,
                "next_review_date": d.next_review_date.isoformat() if d.next_review_date else None,
                "is_review_overdue": is_overdue,
                "diagnosed_by_name": d.diagnosed_by.full_name,
                "recorded_at": d.created_at.isoformat(),
            }
        )

    open_alerts = [
        {
            "id": str(al.id),
            "severity": al.severity,
            "title": al.title,
            "trigger_evidence": al.trigger_evidence,
            "recommended_action": al.recommended_action,
            "status": al.status,
            "created_at": al.created_at.isoformat(),
        }
        for al in PreventiveAlert.objects.filter(
            patient=patient, status__in=["open", "assigned_followup"]
        ).order_by("-created_at")
    ]

    return {
        "patient": {
            "id": str(patient.id),
            "patient_number": patient.patient_number,
            "full_name": patient.full_name,
            "sex": patient.sex,
            "date_of_birth": patient.date_of_birth.isoformat(),
            "ward": patient.ward,
        },
        "overdue_for_review": overdue_review,
        "bp_series": bp_series,
        "glucose_series": glucose_series,
        "weight_series": weight_series,
        "diagnoses": chronic_diagnoses,
        "preventive_alerts": open_alerts,
    }
