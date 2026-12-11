from datetime import date
from decimal import Decimal
from rest_framework import serializers

from appointments.models import Appointment
from patients.models import Patient
from pharmacy.models import Drug, Prescription
from .models import Diagnosis, Visit, VitalSign
from .services import evaluate_vital_sign_flags


class VitalSignReadSerializer(serializers.ModelSerializer):
    patient_number = serializers.CharField(source="patient.patient_number", read_only=True)
    patient_name = serializers.CharField(source="patient.full_name", read_only=True)
    recorded_by_name = serializers.CharField(source="recorded_by.full_name", read_only=True, default="")
    abnormal_flags = serializers.SerializerMethodField()

    class Meta:
        model = VitalSign
        fields = [
            "id",
            "visit",
            "patient",
            "patient_number",
            "patient_name",
            "recorded_by_name",
            "systolic_bp",
            "diastolic_bp",
            "temperature_c",
            "pulse_bpm",
            "respiratory_rate",
            "spo2_pct",
            "weight_kg",
            "height_cm",
            "muac_cm",
            "blood_glucose_mmol",
            "glucose_context",
            "is_abnormal",
            "abnormal_flags",
            "recorded_at",
        ]

    def get_abnormal_flags(self, obj: VitalSign) -> list[str]:
        return evaluate_vital_sign_flags(obj)


class VitalSignCreateSerializer(serializers.Serializer):
    patient_id = serializers.UUIDField()
    visit_id = serializers.UUIDField(required=False, allow_null=True)
    systolic_bp = serializers.IntegerField(required=False, allow_null=True, min_value=40, max_value=300)
    diastolic_bp = serializers.IntegerField(required=False, allow_null=True, min_value=20, max_value=200)
    temperature_c = serializers.DecimalField(
        max_digits=4, decimal_places=1, required=False, allow_null=True, min_value=30, max_value=45
    )
    pulse_bpm = serializers.IntegerField(required=False, allow_null=True, min_value=20, max_value=260)
    respiratory_rate = serializers.IntegerField(required=False, allow_null=True, min_value=5, max_value=100)
    spo2_pct = serializers.IntegerField(required=False, allow_null=True, min_value=40, max_value=100)
    weight_kg = serializers.DecimalField(
        max_digits=5,
        decimal_places=2,
        required=False,
        allow_null=True,
        min_value=Decimal("0.3"),
        max_value=Decimal("350"),
    )
    height_cm = serializers.DecimalField(
        max_digits=5,
        decimal_places=2,
        required=False,
        allow_null=True,
        min_value=Decimal("20"),
        max_value=Decimal("250"),
    )
    muac_cm = serializers.DecimalField(
        max_digits=4,
        decimal_places=1,
        required=False,
        allow_null=True,
        min_value=Decimal("5"),
        max_value=Decimal("60"),
    )
    blood_glucose_mmol = serializers.DecimalField(
        max_digits=4,
        decimal_places=1,
        required=False,
        allow_null=True,
        min_value=Decimal("0.5"),
        max_value=Decimal("45"),
    )
    glucose_context = serializers.ChoiceField(choices=["", "fasting", "random"], required=False, default="")

    def validate_patient_id(self, value):
        if not Patient.objects.filter(pk=value, is_active=True).exists():
            raise serializers.ValidationError("Select an active registered patient.")
        return value

    def validate(self, attrs):
        numeric_keys = [
            "systolic_bp",
            "diastolic_bp",
            "temperature_c",
            "pulse_bpm",
            "respiratory_rate",
            "spo2_pct",
            "weight_kg",
            "height_cm",
            "muac_cm",
            "blood_glucose_mmol",
        ]
        if not any(attrs.get(k) is not None for k in numeric_keys):
            raise serializers.ValidationError("Record at least one vital sign measurement.")
        if (attrs.get("systolic_bp") is None) != (attrs.get("diastolic_bp") is None):
            raise serializers.ValidationError("Provide both systolic and diastolic blood pressure values.")
        return attrs


class DiagnosisReadSerializer(serializers.ModelSerializer):
    category_label = serializers.CharField(source="get_disease_category_display", read_only=True)
    diagnosed_by_name = serializers.CharField(source="diagnosed_by.full_name", read_only=True)
    patient_number = serializers.CharField(source="patient.patient_number", read_only=True)
    patient_name = serializers.CharField(source="patient.full_name", read_only=True)
    facility_name = serializers.CharField(source="visit.facility.name", read_only=True)
    is_review_overdue = serializers.SerializerMethodField()

    class Meta:
        model = Diagnosis
        fields = [
            "id",
            "visit",
            "patient",
            "patient_number",
            "patient_name",
            "facility_name",
            "diagnosed_by_name",
            "icd_code",
            "disease_category",
            "category_label",
            "certainty",
            "title",
            "clinical_notes",
            "is_chronic_enrolled",
            "medication_adherence",
            "next_review_date",
            "is_review_overdue",
            "sensitivity_level",
            "created_at",
        ]

    def get_is_review_overdue(self, obj: Diagnosis) -> bool:
        return bool(obj.next_review_date and obj.next_review_date < date.today())


class DiagnosisInputSerializer(serializers.Serializer):
    disease_category = serializers.ChoiceField(choices=Diagnosis.DISEASE_CATEGORIES)
    icd_code = serializers.CharField(required=False, allow_blank=True, default="", max_length=16)
    certainty = serializers.ChoiceField(choices=["provisional", "confirmed"], required=False, default="confirmed")
    title = serializers.CharField(max_length=180)
    clinical_notes = serializers.CharField(required=False, allow_blank=True, default="")
    is_chronic_enrolled = serializers.BooleanField(required=False, default=False)
    medication_adherence = serializers.ChoiceField(
        choices=["", "good", "fair", "poor"], required=False, default=""
    )
    next_review_date = serializers.DateField(required=False, allow_null=True)
    sensitivity_level = serializers.ChoiceField(
        choices=["standard", "restricted"], required=False, default="standard"
    )


class PrescriptionLineInputSerializer(serializers.Serializer):
    drug_id = serializers.UUIDField()
    dosage_instruction = serializers.CharField(max_length=160)
    frequency = serializers.CharField(max_length=64)
    duration_days = serializers.IntegerField(min_value=1, max_value=180)
    quantity_prescribed = serializers.IntegerField(min_value=1, max_value=500)

    def validate_drug_id(self, value):
        if not Drug.objects.filter(pk=value, is_active=True).exists():
            raise serializers.ValidationError("Select an active essential drug from the formulary.")
        return value


class VisitReadSerializer(serializers.ModelSerializer):
    patient_number = serializers.CharField(source="patient.patient_number", read_only=True)
    patient_name = serializers.CharField(source="patient.full_name", read_only=True)
    facility_name = serializers.CharField(source="facility.name", read_only=True)
    attending_staff_name = serializers.CharField(source="attending_staff.full_name", read_only=True)
    visit_type_label = serializers.CharField(source="get_visit_type_display", read_only=True)
    outcome_label = serializers.CharField(source="get_outcome_display", read_only=True)
    vital_signs = VitalSignReadSerializer(many=True, read_only=True)
    diagnoses = serializers.SerializerMethodField()
    prescriptions = serializers.SerializerMethodField()

    class Meta:
        model = Visit
        fields = [
            "id",
            "visit_number",
            "patient",
            "patient_number",
            "patient_name",
            "facility",
            "facility_name",
            "appointment",
            "attending_staff_name",
            "visit_type",
            "visit_type_label",
            "sensitivity_level",
            "chief_complaint",
            "history_of_present_illness",
            "physical_examination",
            "clinical_assessment",
            "treatment_plan",
            "follow_up_date",
            "outcome",
            "outcome_label",
            "consultation_started_at",
            "consultation_ended_at",
            "vital_signs",
            "diagnoses",
            "prescriptions",
            "created_at",
        ]

    def get_diagnoses(self, obj: Visit):
        include_restricted = bool(self.context.get("include_restricted", False))
        qs = obj.diagnoses.select_related("diagnosed_by", "visit__facility", "patient").all()
        if not include_restricted:
            qs = qs.exclude(sensitivity_level="restricted")
        return DiagnosisReadSerializer(qs, many=True).data

    def get_prescriptions(self, obj: Visit):
        rxs = Prescription.objects.prefetch_related("items__drug").filter(visit=obj)
        return [
            {
                "id": str(rx.id),
                "status": rx.status,
                "clinical_notes": rx.clinical_notes,
                "items": [
                    {
                        "drug_name": str(it.drug),
                        "dosage_instruction": it.dosage_instruction,
                        "frequency": it.frequency,
                        "duration_days": it.duration_days,
                        "quantity_prescribed": it.quantity_prescribed,
                    }
                    for it in rx.items.all()
                ],
            }
            for rx in rxs
        ]


class VisitCreateSerializer(serializers.Serializer):
    patient_id = serializers.UUIDField()
    appointment_id = serializers.UUIDField(required=False, allow_null=True)
    visit_type = serializers.ChoiceField(choices=Visit.VISIT_TYPES, default="outpatient")
    sensitivity_level = serializers.ChoiceField(choices=["standard", "restricted"], default="standard")
    chief_complaint = serializers.CharField(min_length=3, max_length=1500)
    history_of_present_illness = serializers.CharField(required=False, allow_blank=True, default="")
    physical_examination = serializers.CharField(required=False, allow_blank=True, default="")
    clinical_assessment = serializers.CharField(required=False, allow_blank=True, default="")
    treatment_plan = serializers.CharField(required=False, allow_blank=True, default="")
    follow_up_date = serializers.DateField(required=False, allow_null=True)
    outcome = serializers.ChoiceField(choices=Visit.OUTCOMES, default="treated_outpatient")
    complete_appointment = serializers.BooleanField(required=False, default=True)

    # Optional inline vital signs, diagnoses, and prescription lines
    vitals = VitalSignCreateSerializer(required=False, allow_null=True)
    diagnoses = DiagnosisInputSerializer(many=True, required=False, default=list)
    prescription_items = PrescriptionLineInputSerializer(many=True, required=False, default=list)
    prescription_notes = serializers.CharField(required=False, allow_blank=True, default="")

    def validate_patient_id(self, value):
        if not Patient.objects.filter(pk=value, is_active=True).exists():
            raise serializers.ValidationError("Select an active registered patient.")
        return value

    def validate_appointment_id(self, value):
        if value and not Appointment.objects.filter(pk=value).exists():
            raise serializers.ValidationError("Invalid appointment reference.")
        return value


class DrugFormularySerializer(serializers.ModelSerializer):
    display_label = serializers.SerializerMethodField()

    class Meta:
        model = Drug
        fields = ["id", "code", "generic_name", "category", "dosage_form", "strength", "unit", "display_label"]

    def get_display_label(self, obj: Drug) -> str:
        return f"{obj.generic_name} {obj.strength} ({obj.dosage_form})".strip()
