from datetime import date
from typing import Any
from rest_framework import serializers

from appointments.models import Appointment
from authentication.models import User, UserRole, normalize_nigerian_phone
from consultations.models import Visit
from facilities.models import Facility
from immunisation.models import ImmunisationRecord
from laboratory.models import LabRequest
from maternal_health.models import ANCEpisode
from pharmacy.models import Prescription
from recommendations.models import PreventiveAlert
from referrals.models import Referral
from .models import Allergy, MedicalHistory, Patient, PatientConsent, PatientContact
from .services import generate_qr_svg_data_uri


class PatientContactSerializer(serializers.ModelSerializer):
    class Meta:
        model = PatientContact
        fields = [
            "id",
            "contact_type",
            "full_name",
            "relationship",
            "phone",
            "address",
            "receives_sms_reminders",
            "is_primary",
            "created_at",
        ]
        read_only_fields = ["id", "created_at"]

    def validate_phone(self, value: str) -> str:
        norm = normalize_nigerian_phone(value)
        if not norm:
            raise serializers.ValidationError("Enter a valid Nigerian phone number (e.g. 0803 123 4567).")
        return norm


class PatientConsentSerializer(serializers.ModelSerializer):
    consent_label = serializers.CharField(source="get_consent_type_display", read_only=True)

    class Meta:
        model = PatientConsent
        fields = ["id", "consent_type", "consent_label", "granted", "notes", "granted_at", "revoked_at"]
        read_only_fields = ["id", "granted_at"]


class AllergySerializer(serializers.ModelSerializer):
    recorded_by_name = serializers.CharField(source="recorded_by.full_name", read_only=True, default="")

    class Meta:
        model = Allergy
        fields = [
            "id",
            "allergen",
            "category",
            "severity",
            "reaction",
            "is_active",
            "recorded_by_name",
            "created_at",
        ]
        read_only_fields = ["id", "recorded_by_name", "created_at"]


class MedicalHistorySerializer(serializers.ModelSerializer):
    recorded_by_name = serializers.CharField(source="recorded_by.full_name", read_only=True, default="")

    class Meta:
        model = MedicalHistory
        fields = [
            "id",
            "condition_name",
            "category",
            "diagnosis_date",
            "status",
            "sensitivity_level",
            "notes",
            "recorded_by_name",
            "created_at",
        ]
        read_only_fields = ["id", "recorded_by_name", "created_at"]


class PatientListSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(read_only=True)
    primary_facility_name = serializers.CharField(source="primary_facility.name", read_only=True)
    age_years = serializers.SerializerMethodField()
    active_allergy_count = serializers.SerializerMethodField()

    class Meta:
        model = Patient
        fields = [
            "id",
            "patient_number",
            "qr_token",
            "full_name",
            "first_name",
            "last_name",
            "date_of_birth",
            "age_years",
            "sex",
            "phone",
            "ward",
            "community",
            "blood_group",
            "genotype",
            "preferred_language",
            "is_vulnerable_priority",
            "is_synthetic_demo",
            "primary_facility",
            "primary_facility_name",
            "active_allergy_count",
            "created_at",
        ]

    def get_age_years(self, obj: Patient) -> int:
        today = date.today()
        return max(
            today.year - obj.date_of_birth.year - ((today.month, today.day) < (obj.date_of_birth.month, obj.date_of_birth.day)),
            0,
        )

    def get_active_allergy_count(self, obj: Patient) -> int | None:
        request = self.context.get("request")
        user = getattr(request, "user", None)
        if user and user.is_authenticated and user.has_role_permission("patients:read_clinical"):
            return obj.allergies.filter(is_active=True).count()
        return None


class StaffPatientRegistrationSerializer(serializers.Serializer):
    first_name = serializers.CharField(max_length=80)
    middle_name = serializers.CharField(max_length=80, required=False, allow_blank=True, default="")
    last_name = serializers.CharField(max_length=80)
    date_of_birth = serializers.DateField()
    dob_estimated = serializers.BooleanField(required=False, default=False)
    sex = serializers.ChoiceField(choices=["female", "male"])
    phone = serializers.CharField(max_length=24, required=False, allow_blank=True, default="")
    email = serializers.EmailField(required=False, allow_blank=True, default="")
    ward = serializers.CharField(max_length=80)
    community = serializers.CharField(max_length=120, required=False, allow_blank=True, default="")
    address = serializers.CharField(required=False, allow_blank=True, default="")
    blood_group = serializers.ChoiceField(
        choices=["", "A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"], required=False, default=""
    )
    genotype = serializers.ChoiceField(
        choices=["", "AA", "AS", "AC", "SS", "SC"], required=False, default=""
    )
    preferred_language = serializers.ChoiceField(choices=["en", "ebira"], required=False, default="en")
    bhcpf_enrolment_id = serializers.CharField(max_length=40, required=False, allow_blank=True, default="")
    is_vulnerable_priority = serializers.BooleanField(required=False, default=False)
    primary_facility_id = serializers.UUIDField(required=False, allow_null=True)

    # Next of Kin / Caregiver
    next_of_kin_name = serializers.CharField(max_length=140, required=False, allow_blank=True, default="")
    next_of_kin_relationship = serializers.CharField(max_length=48, required=False, allow_blank=True, default="")
    next_of_kin_phone = serializers.CharField(max_length=24, required=False, allow_blank=True, default="")
    contact_type = serializers.ChoiceField(
        choices=["next_of_kin", "emergency", "caregiver"], required=False, default="next_of_kin"
    )

    # Optional clinical baseline (only recorded if creator has clinical permission)
    initial_allergy_allergen = serializers.CharField(max_length=120, required=False, allow_blank=True, default="")
    initial_allergy_severity = serializers.ChoiceField(
        choices=["mild", "moderate", "severe", "life_threatening"], required=False, default="moderate"
    )
    initial_allergy_reaction = serializers.CharField(required=False, allow_blank=True, default="")
    initial_chronic_condition = serializers.CharField(max_length=160, required=False, allow_blank=True, default="")

    # NDPA 2023 Consent & Human Duplicate Override
    sms_consent = serializers.BooleanField(required=False, default=True)
    confirm_not_duplicate = serializers.BooleanField(required=False, default=False)

    def validate_date_of_birth(self, value: date) -> date:
        if value > date.today():
            raise serializers.ValidationError("Date of birth cannot be in the future.")
        return value

    def validate_phone(self, value: str) -> str:
        if not value.strip():
            return ""
        norm = normalize_nigerian_phone(value)
        if not norm:
            raise serializers.ValidationError("Enter a valid Nigerian phone number (e.g. 0803 123 4567).")
        return norm

    def validate_next_of_kin_phone(self, value: str) -> str:
        if not value.strip():
            return ""
        norm = normalize_nigerian_phone(value)
        if not norm:
            raise serializers.ValidationError("Enter a valid Nigerian phone number for Next of Kin / Caregiver.")
        return norm


class PatientUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Patient
        fields = [
            "first_name",
            "middle_name",
            "last_name",
            "date_of_birth",
            "dob_estimated",
            "sex",
            "phone",
            "email",
            "ward",
            "community",
            "address",
            "blood_group",
            "genotype",
            "preferred_language",
            "bhcpf_enrolment_id",
            "is_vulnerable_priority",
        ]

    def validate_phone(self, value: str) -> str:
        if not value.strip():
            return ""
        norm = normalize_nigerian_phone(value)
        if not norm:
            raise serializers.ValidationError("Enter a valid Nigerian phone number.")
        return norm


def build_longitudinal_ehr_payload(patient: Patient, viewer: User) -> dict[str, Any]:
    """
    Constructs a role-scoped Unified Electronic Patient Health Record (HOD Section 2.3B & 4.1).
    - Non-clinical roles (Records Officer, Pharmacist, Lab, CHW, PHC Admin) receive strictly
      demographics, QR identification, contacts, consents, and appointment status.
    - Clinical roles (Clinician, Nurse/Midwife) and the Patient/Caregiver themselves receive
      longitudinal clinical summaries, while `restricted` sensitive records require explicit
      `can_access_sensitive_clinical` clearance.
    """
    is_own_or_dependent = (
        viewer.role == UserRole.PATIENT
        and (
            patient.portal_user_id == viewer.id
            or patient.contacts.filter(caregiver_user_id=viewer.id).exists()
        )
    )
    can_view_clinical = viewer.has_role_permission("patients:read_clinical") or is_own_or_dependent
    can_view_sensitive = viewer.can_access_sensitive_clinical or is_own_or_dependent

    today = date.today()
    age_years = max(
        today.year
        - patient.date_of_birth.year
        - ((today.month, today.day) < (patient.date_of_birth.month, patient.date_of_birth.day)),
        0,
    )

    appointments = [
        {
            "id": str(apt.id),
            "scheduled_date": apt.scheduled_date.isoformat(),
            "scheduled_time": apt.scheduled_time.strftime("%H:%M") if apt.scheduled_time else None,
            "service_name": apt.service.name,
            "facility_name": apt.facility.name,
            "priority_tier": apt.priority_tier,
            "queue_token": apt.queue_token,
            "status": apt.status,
            "reason": apt.reason if can_view_clinical else "",
        }
        for apt in Appointment.objects.select_related("service", "facility")
        .filter(patient=patient)
        .order_by("-scheduled_date")[:15]
    ]

    base_payload: dict[str, Any] = {
        "id": str(patient.id),
        "patient_number": patient.patient_number,
        "qr_token": str(patient.qr_token),
        "qr_svg_data_uri": generate_qr_svg_data_uri(str(patient.qr_token)),
        "first_name": patient.first_name,
        "middle_name": patient.middle_name,
        "last_name": patient.last_name,
        "full_name": patient.full_name,
        "date_of_birth": patient.date_of_birth.isoformat(),
        "dob_estimated": patient.dob_estimated,
        "age_years": age_years,
        "sex": patient.sex,
        "phone": patient.phone,
        "email": patient.email,
        "ward": patient.ward,
        "community": patient.community,
        "address": patient.address,
        "blood_group": patient.blood_group,
        "genotype": patient.genotype,
        "preferred_language": patient.preferred_language,
        "bhcpf_enrolment_id": patient.bhcpf_enrolment_id,
        "is_vulnerable_priority": patient.is_vulnerable_priority,
        "is_synthetic_demo": patient.is_synthetic_demo,
        "primary_facility": {
            "id": str(patient.primary_facility_id),
            "code": patient.primary_facility.code,
            "name": patient.primary_facility.name,
            "ward": patient.primary_facility.ward,
            "phone": patient.primary_facility.phone,
        },
        "contacts": PatientContactSerializer(patient.contacts.all(), many=True).data,
        "consents": PatientConsentSerializer(patient.consents.all(), many=True).data,
        "appointments": appointments,
        "clinical_access_granted": can_view_clinical,
        "sensitive_access_granted": can_view_sensitive,
        "created_at": patient.created_at.isoformat(),
    }

    if not can_view_clinical:
        base_payload["clinical_summary"] = None
        return base_payload

    histories_qs = patient.medical_histories.select_related("recorded_by").all()
    visits_qs = (
        Visit.objects.select_related("facility", "attending_staff")
        .prefetch_related("vital_signs", "diagnoses")
        .filter(patient=patient)
    )
    if not can_view_sensitive:
        histories_qs = histories_qs.exclude(sensitivity_level="restricted")
        visits_qs = visits_qs.exclude(sensitivity_level="restricted")

    visits_data = []
    for v in visits_qs[:20]:
        diags = [
            {
                "id": str(d.id),
                "icd_code": d.icd_code,
                "disease_category": d.disease_category,
                "certainty": d.certainty,
                "title": d.title,
                "is_chronic_enrolled": d.is_chronic_enrolled,
                "next_review_date": d.next_review_date.isoformat() if d.next_review_date else None,
            }
            for d in v.diagnoses.all()
            if can_view_sensitive or d.sensitivity_level != "restricted"
        ]
        vitals = [
            {
                "id": str(vs.id),
                "systolic_bp": vs.systolic_bp,
                "diastolic_bp": vs.diastolic_bp,
                "temperature_c": float(vs.temperature_c) if vs.temperature_c is not None else None,
                "pulse_bpm": vs.pulse_bpm,
                "weight_kg": float(vs.weight_kg) if vs.weight_kg is not None else None,
                "blood_glucose_mmol": float(vs.blood_glucose_mmol) if vs.blood_glucose_mmol is not None else None,
                "is_abnormal": vs.is_abnormal,
            }
            for vs in v.vital_signs.all()
        ]
        visits_data.append(
            {
                "id": str(v.id),
                "visit_number": v.visit_number,
                "visit_type": v.visit_type,
                "facility_name": v.facility.name,
                "attending_staff_name": v.attending_staff.full_name,
                "chief_complaint": v.chief_complaint,
                "clinical_assessment": v.clinical_assessment,
                "treatment_plan": v.treatment_plan,
                "outcome": v.outcome,
                "consultation_started_at": v.consultation_started_at.isoformat(),
                "follow_up_date": v.follow_up_date.isoformat() if v.follow_up_date else None,
                "vital_signs": vitals,
                "diagnoses": diags,
            }
        )

    prescriptions_data = [
        {
            "id": str(rx.id),
            "status": rx.status,
            "facility_name": rx.facility.name,
            "prescribed_by_name": rx.prescribed_by.full_name,
            "prescribed_at": rx.prescribed_at.isoformat(),
            "items": [
                {
                    "drug_name": str(item.drug),
                    "dosage_instruction": item.dosage_instruction,
                    "frequency": item.frequency,
                    "duration_days": item.duration_days,
                    "quantity_prescribed": item.quantity_prescribed,
                    "quantity_dispensed": item.quantity_dispensed,
                }
                for item in rx.items.select_related("drug").all()
            ],
        }
        for rx in Prescription.objects.select_related("facility", "prescribed_by")
        .filter(patient=patient)
        .order_by("-prescribed_at")[:15]
    ]

    anc_data = [
        {
            "id": str(ep.id),
            "gravida": ep.gravida,
            "para": ep.para,
            "lmp_date": ep.lmp_date.isoformat(),
            "edd_date": ep.edd_date.isoformat(),
            "risk_level": ep.risk_level,
            "status": ep.status,
            "visits_count": ep.anc_visits.count(),
        }
        for ep in ANCEpisode.objects.filter(patient=patient)
    ]

    immunisations_data = [
        {
            "id": str(im.id),
            "vaccine_code": im.vaccine_schedule.vaccine_code,
            "vaccine_name": im.vaccine_schedule.vaccine_name,
            "milestone_label": im.vaccine_schedule.milestone_label,
            "due_date": im.due_date.isoformat(),
            "date_administered": im.date_administered.isoformat() if im.date_administered else None,
            "status": im.status,
        }
        for im in ImmunisationRecord.objects.select_related("vaccine_schedule").filter(patient=patient)
    ]

    labs_data = [
        {
            "id": str(lr.id),
            "test_name": lr.test_name,
            "priority": lr.priority,
            "status": lr.status,
            "requested_at": lr.requested_at.isoformat(),
            "result_value": lr.result.result_value if hasattr(lr, "result") else None,
            "is_abnormal": lr.result.is_abnormal if hasattr(lr, "result") else False,
        }
        for lr in LabRequest.objects.select_related("result").filter(patient=patient)[:15]
    ]

    referrals_data = [
        {
            "id": str(rf.id),
            "referral_number": rf.referral_number,
            "urgency": rf.urgency,
            "source_facility_name": rf.source_facility.name,
            "destination_facility_name": rf.destination_facility.name,
            "provisional_diagnosis": rf.provisional_diagnosis,
            "status": rf.status,
            "referred_at": rf.referred_at.isoformat(),
        }
        for rf in Referral.objects.select_related("source_facility", "destination_facility").filter(patient=patient)
    ]

    alerts_data = [
        {
            "id": str(al.id),
            "severity": al.severity,
            "title": al.title,
            "trigger_evidence": al.trigger_evidence,
            "recommended_action": al.recommended_action,
            "status": al.status,
            "created_at": al.created_at.isoformat(),
        }
        for al in PreventiveAlert.objects.filter(patient=patient, status__in=["open", "assigned_followup"])
    ]

    base_payload["clinical_summary"] = {
        "allergies": AllergySerializer(patient.allergies.filter(is_active=True), many=True).data,
        "medical_histories": MedicalHistorySerializer(histories_qs, many=True).data,
        "preventive_alerts": alerts_data,
        "visits": visits_data,
        "prescriptions": prescriptions_data,
        "anc_episodes": anc_data,
        "immunisations": immunisations_data,
        "lab_requests": labs_data,
        "referrals": referrals_data,
    }
    return base_payload
