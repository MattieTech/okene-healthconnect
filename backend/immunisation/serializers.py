from datetime import date
from decimal import Decimal
from rest_framework import serializers

from patients.models import Patient
from recommendations.models import FollowUpTask
from .models import ImmunisationRecord, VaccineSchedule


class VaccineScheduleSerializer(serializers.ModelSerializer):
    class Meta:
        model = VaccineSchedule
        fields = [
            "id",
            "vaccine_code",
            "vaccine_name",
            "dose_number",
            "recommended_age_weeks",
            "milestone_label",
            "route_of_administration",
            "target_disease",
        ]


class ImmunisationRecordReadSerializer(serializers.ModelSerializer):
    patient_number = serializers.CharField(source="patient.patient_number", read_only=True)
    patient_name = serializers.CharField(source="patient.full_name", read_only=True)
    patient_ward = serializers.CharField(source="patient.ward", read_only=True)
    vaccine_code = serializers.CharField(source="vaccine_schedule.vaccine_code", read_only=True)
    vaccine_name = serializers.CharField(source="vaccine_schedule.vaccine_name", read_only=True)
    milestone_label = serializers.CharField(source="vaccine_schedule.milestone_label", read_only=True)
    administered_by_name = serializers.CharField(
        source="administered_by.full_name", read_only=True, default=""
    )
    caregiver_phone = serializers.SerializerMethodField()

    class Meta:
        model = ImmunisationRecord
        fields = [
            "id",
            "patient",
            "patient_number",
            "patient_name",
            "patient_ward",
            "vaccine_schedule",
            "vaccine_code",
            "vaccine_name",
            "milestone_label",
            "due_date",
            "date_administered",
            "batch_number_text",
            "status",
            "aefi_observed",
            "notes",
            "administered_by_name",
            "caregiver_phone",
        ]

    def get_caregiver_phone(self, obj: ImmunisationRecord) -> str:
        c = obj.patient.contacts.filter(contact_type="caregiver").first() or obj.patient.contacts.first()
        return c.phone if c else obj.patient.phone


class ChildRegisterSerializer(serializers.Serializer):
    first_name = serializers.CharField(max_length=80)
    last_name = serializers.CharField(max_length=80)
    date_of_birth = serializers.DateField()
    sex = serializers.ChoiceField(choices=["female", "male"])
    ward = serializers.CharField(max_length=80)
    caregiver_name = serializers.CharField(max_length=140)
    caregiver_relationship = serializers.CharField(max_length=48, default="Mother")
    caregiver_phone = serializers.CharField(max_length=24)
    sms_consent = serializers.BooleanField(default=True)

    def validate_date_of_birth(self, value: date) -> date:
        if value > date.today():
            raise serializers.ValidationError("Child date of birth cannot be in the future.")
        return value


class AdministerVaccineSerializer(serializers.Serializer):
    date_administered = serializers.DateField(required=False, default=date.today)
    batch_number_text = serializers.CharField(max_length=64)
    aefi_observed = serializers.BooleanField(required=False, default=False)
    notes = serializers.CharField(required=False, allow_blank=True, default="")


class GrowthMeasurementCreateSerializer(serializers.Serializer):
    patient_id = serializers.UUIDField()
    measured_date = serializers.DateField(required=False, default=date.today)
    weight_kg = serializers.DecimalField(max_digits=5, decimal_places=2, min_value=Decimal("0.5"), max_value=Decimal("80"))
    height_cm = serializers.DecimalField(
        max_digits=5, decimal_places=2, required=False, allow_null=True, min_value=Decimal("30"), max_value=Decimal("180")
    )
    head_circumference_cm = serializers.DecimalField(
        max_digits=4, decimal_places=1, required=False, allow_null=True, min_value=Decimal("20"), max_value=Decimal("65")
    )
    muac_cm = serializers.DecimalField(
        max_digits=4, decimal_places=1, required=False, allow_null=True, min_value=Decimal("6"), max_value=Decimal("30")
    )
    feeding_practice = serializers.CharField(required=False, allow_blank=True, default="", max_length=48)
    notes = serializers.CharField(required=False, allow_blank=True, default="")

    def validate_patient_id(self, value):
        if not Patient.objects.filter(pk=value, is_active=True).exists():
            raise serializers.ValidationError("Select an active child patient.")
        return value


class DefaulterTaskReadSerializer(serializers.ModelSerializer):
    patient_number = serializers.CharField(source="patient.patient_number", read_only=True)
    patient_name = serializers.CharField(source="patient.full_name", read_only=True)
    patient_ward = serializers.CharField(source="patient.ward", read_only=True)
    assigned_to_name = serializers.CharField(source="assigned_to.full_name", read_only=True, default="Unassigned")

    class Meta:
        model = FollowUpTask
        fields = [
            "id",
            "patient",
            "patient_number",
            "patient_name",
            "patient_ward",
            "assigned_to_name",
            "task_type",
            "priority",
            "reason",
            "due_date",
            "status",
            "outcome_notes",
            "completed_at",
        ]


class ResolveDefaulterTaskSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=["in_progress", "completed", "unreachable"])
    outcome_notes = serializers.CharField(min_length=3, max_length=500)
