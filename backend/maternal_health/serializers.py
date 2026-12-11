from datetime import date
from decimal import Decimal
from rest_framework import serializers

from facilities.models import Facility
from patients.models import Patient
from .models import ANCEpisode, ANCVisit, FamilyPlanningRecord, PostnatalVisit


class ANCVisitReadSerializer(serializers.ModelSerializer):
    recorded_by_name = serializers.CharField(source="recorded_by.full_name", read_only=True)

    class Meta:
        model = ANCVisit
        fields = [
            "id",
            "anc_episode",
            "contact_number",
            "visit_date",
            "gestational_age_weeks",
            "systolic_bp",
            "diastolic_bp",
            "weight_kg",
            "fundal_height_cm",
            "fetal_heart_rate",
            "fetal_presentation",
            "oedema_present",
            "urine_protein",
            "urine_glucose",
            "haemoglobin_g_dl",
            "iptp_sp_given",
            "tt_vaccine_given",
            "iron_folate_dispensed",
            "health_education_topics",
            "risk_flags",
            "requires_clinician_review",
            "next_appointment_date",
            "clinical_notes",
            "recorded_by_name",
            "created_at",
        ]


class PostnatalVisitReadSerializer(serializers.ModelSerializer):
    mother_name = serializers.CharField(source="mother_patient.full_name", read_only=True)
    mother_number = serializers.CharField(source="mother_patient.patient_number", read_only=True)
    recorded_by_name = serializers.CharField(source="recorded_by.full_name", read_only=True)
    timing_label = serializers.CharField(source="get_visit_timing_display", read_only=True)

    class Meta:
        model = PostnatalVisit
        fields = [
            "id",
            "anc_episode",
            "mother_patient",
            "mother_name",
            "mother_number",
            "newborn_patient",
            "visit_timing",
            "timing_label",
            "visit_date",
            "maternal_bp",
            "maternal_temp_c",
            "uterine_involution_normal",
            "breastfeeding_counselled",
            "newborn_cord_status",
            "newborn_weight_kg",
            "notes",
            "next_visit_date",
            "recorded_by_name",
            "created_at",
        ]


class ANCEpisodeReadSerializer(serializers.ModelSerializer):
    patient_number = serializers.CharField(source="patient.patient_number", read_only=True)
    patient_name = serializers.CharField(source="patient.full_name", read_only=True)
    patient_phone = serializers.CharField(source="patient.phone", read_only=True)
    facility_name = serializers.CharField(source="facility.name", read_only=True)
    facility_has_delivery = serializers.BooleanField(source="facility.has_delivery_services", read_only=True)
    planned_delivery_facility_name = serializers.CharField(
        source="planned_delivery_facility.name", read_only=True, default=""
    )
    risk_level_label = serializers.CharField(source="get_risk_level_display", read_only=True)
    anc_visits = ANCVisitReadSerializer(many=True, read_only=True)
    postnatal_visits = PostnatalVisitReadSerializer(many=True, read_only=True)

    class Meta:
        model = ANCEpisode
        fields = [
            "id",
            "patient",
            "patient_number",
            "patient_name",
            "patient_phone",
            "facility",
            "facility_name",
            "facility_has_delivery",
            "gravida",
            "para",
            "lmp_date",
            "edd_date",
            "edd_calculation_method",
            "previous_caesarean",
            "obstetric_history_notes",
            "risk_level",
            "risk_level_label",
            "planned_delivery_facility",
            "planned_delivery_facility_name",
            "delivery_plan_notes",
            "status",
            "delivery_date",
            "delivery_mode",
            "delivery_outcome",
            "anc_visits",
            "postnatal_visits",
            "created_at",
        ]


class ANCEpisodeCreateSerializer(serializers.Serializer):
    patient_id = serializers.UUIDField()
    gravida = serializers.IntegerField(min_value=1, max_value=20, default=1)
    para = serializers.IntegerField(min_value=0, max_value=20, default=0)
    lmp_date = serializers.DateField()
    edd_date = serializers.DateField(required=False, allow_null=True)
    edd_calculation_method = serializers.ChoiceField(
        choices=["lmp_naegele", "ultrasound"], required=False, default="lmp_naegele"
    )
    previous_caesarean = serializers.BooleanField(required=False, default=False)
    obstetric_history_notes = serializers.CharField(required=False, allow_blank=True, default="")
    planned_delivery_facility_id = serializers.UUIDField(required=False, allow_null=True)
    delivery_plan_notes = serializers.CharField(required=False, allow_blank=True, default="")

    def validate_patient_id(self, value):
        patient = Patient.objects.filter(pk=value, is_active=True).first()
        if not patient:
            raise serializers.ValidationError("Select an active registered patient.")
        if patient.sex != "female":
            raise serializers.ValidationError("Antenatal care registration is restricted to female patients.")
        return value

    def validate_lmp_date(self, value: date) -> date:
        if value > date.today():
            raise serializers.ValidationError("Last Menstrual Period (LMP) date cannot be in the future.")
        return value

    def validate_planned_delivery_facility_id(self, value):
        if value and not Facility.objects.filter(pk=value, is_active=True).exists():
            raise serializers.ValidationError("Select a valid delivery facility.")
        return value


class ANCVisitCreateSerializer(serializers.Serializer):
    visit_date = serializers.DateField(required=False, default=date.today)
    systolic_bp = serializers.IntegerField(min_value=50, max_value=280)
    diastolic_bp = serializers.IntegerField(min_value=30, max_value=180)
    weight_kg = serializers.DecimalField(max_digits=5, decimal_places=2, min_value=Decimal("25"), max_value=Decimal("250"))
    fundal_height_cm = serializers.DecimalField(
        max_digits=4, decimal_places=1, required=False, allow_null=True, min_value=Decimal("5"), max_value=Decimal("55")
    )
    fetal_heart_rate = serializers.IntegerField(required=False, allow_null=True, min_value=60, max_value=220)
    fetal_presentation = serializers.CharField(required=False, allow_blank=True, default="", max_length=32)
    oedema_present = serializers.BooleanField(required=False, default=False)
    urine_protein = serializers.CharField(required=False, default="negative", max_length=16)
    urine_glucose = serializers.CharField(required=False, default="negative", max_length=16)
    haemoglobin_g_dl = serializers.DecimalField(
        max_digits=4, decimal_places=1, required=False, allow_null=True, min_value=Decimal("2.0"), max_value=Decimal("20.0")
    )
    iptp_sp_given = serializers.BooleanField(required=False, default=False)
    tt_vaccine_given = serializers.BooleanField(required=False, default=False)
    iron_folate_dispensed = serializers.BooleanField(required=False, default=True)
    health_education_topics = serializers.CharField(required=False, allow_blank=True, default="")
    next_appointment_date = serializers.DateField(required=False, allow_null=True)
    clinical_notes = serializers.CharField(required=False, allow_blank=True, default="")


class DeliveryOutcomeSerializer(serializers.Serializer):
    delivery_date = serializers.DateField()
    delivery_mode = serializers.CharField(max_length=32)
    delivery_outcome = serializers.CharField(max_length=64)


class PostnatalVisitCreateSerializer(serializers.Serializer):
    anc_episode_id = serializers.UUIDField(required=False, allow_null=True)
    mother_patient_id = serializers.UUIDField()
    visit_timing = serializers.ChoiceField(choices=["within_24h", "day_3", "day_7_to_14", "week_6"])
    visit_date = serializers.DateField(required=False, default=date.today)
    maternal_bp = serializers.CharField(required=False, allow_blank=True, default="", max_length=16)
    maternal_temp_c = serializers.DecimalField(max_digits=4, decimal_places=1, required=False, allow_null=True)
    uterine_involution_normal = serializers.BooleanField(required=False, default=True)
    breastfeeding_counselled = serializers.BooleanField(required=False, default=True)
    newborn_cord_status = serializers.CharField(required=False, default="clean_and_dry", max_length=48)
    newborn_weight_kg = serializers.DecimalField(max_digits=4, decimal_places=2, required=False, allow_null=True)
    notes = serializers.CharField(required=False, allow_blank=True, default="")
    next_visit_date = serializers.DateField(required=False, allow_null=True)


class FamilyPlanningReadSerializer(serializers.ModelSerializer):
    patient_number = serializers.CharField(source="patient.patient_number", read_only=True)
    patient_name = serializers.CharField(source="patient.full_name", read_only=True)
    method_label = serializers.CharField(source="get_method_category_display", read_only=True)
    recorded_by_name = serializers.CharField(source="recorded_by.full_name", read_only=True)

    class Meta:
        model = FamilyPlanningRecord
        fields = [
            "id",
            "patient",
            "patient_number",
            "patient_name",
            "visit_date",
            "counselling_provided",
            "method_category",
            "method_label",
            "acceptor_type",
            "next_follow_up_date",
            "confidential_notes",
            "recorded_by_name",
            "created_at",
        ]


class FamilyPlanningCreateSerializer(serializers.Serializer):
    patient_id = serializers.UUIDField()
    visit_date = serializers.DateField(required=False, default=date.today)
    counselling_provided = serializers.BooleanField(required=False, default=True)
    method_category = serializers.ChoiceField(
        choices=[
            "oral_pills",
            "injectable",
            "implant",
            "iud",
            "barrier_condoms",
            "natural_counselling",
            "none",
        ]
    )
    acceptor_type = serializers.ChoiceField(
        choices=["new", "revisit", "method_switch", "discontinuation"], default="new"
    )
    next_follow_up_date = serializers.DateField(required=False, allow_null=True)
    confidential_notes = serializers.CharField(required=False, allow_blank=True, default="")
