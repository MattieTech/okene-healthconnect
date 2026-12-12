from rest_framework import serializers

from facilities.models import Facility
from patients.models import Patient
from .models import CounterReferral, Referral


class CounterReferralSerializer(serializers.ModelSerializer):
    class Meta:
        model = CounterReferral
        fields = [
            "id",
            "receiving_clinician_name",
            "final_diagnosis",
            "treatment_provided",
            "phc_follow_up_plan",
            "outcome_status",
            "recorded_at",
        ]


class ReferralReadSerializer(serializers.ModelSerializer):
    patient_number = serializers.CharField(source="patient.patient_number", read_only=True)
    patient_name = serializers.CharField(source="patient.full_name", read_only=True)
    patient_sex = serializers.CharField(source="patient.sex", read_only=True)
    patient_dob = serializers.DateField(source="patient.date_of_birth", read_only=True)
    patient_phone = serializers.CharField(source="patient.phone", read_only=True)
    source_facility_name = serializers.CharField(source="source_facility.name", read_only=True)
    destination_facility_name = serializers.CharField(source="destination_facility.name", read_only=True)
    referred_by_name = serializers.CharField(source="referred_by.full_name", read_only=True)
    urgency_label = serializers.CharField(source="get_urgency_display", read_only=True)
    status_label = serializers.CharField(source="get_status_display", read_only=True)
    counter_referral = CounterReferralSerializer(read_only=True)

    class Meta:
        model = Referral
        fields = [
            "id",
            "referral_number",
            "patient",
            "patient_number",
            "patient_name",
            "patient_sex",
            "patient_dob",
            "patient_phone",
            "source_facility",
            "source_facility_name",
            "destination_facility",
            "destination_facility_name",
            "referred_by_name",
            "urgency",
            "urgency_label",
            "reason_for_referral",
            "provisional_diagnosis",
            "clinical_summary",
            "pre_referral_treatment",
            "status",
            "status_label",
            "rejection_reason",
            "referred_at",
            "accepted_at",
            "attended_at",
            "closed_at",
            "counter_referral",
        ]


class ReferralCreateSerializer(serializers.Serializer):
    patient_id = serializers.UUIDField()
    destination_facility_id = serializers.UUIDField()
    urgency = serializers.ChoiceField(choices=["emergency", "urgent", "routine"], default="urgent")
    reason_for_referral = serializers.CharField(min_length=5)
    provisional_diagnosis = serializers.CharField(max_length=200)
    clinical_summary = serializers.CharField(min_length=5)
    pre_referral_treatment = serializers.CharField(required=False, allow_blank=True, default="")

    def validate_patient_id(self, value):
        if not Patient.objects.filter(pk=value, is_active=True).exists():
            raise serializers.ValidationError("Select an active registered patient.")
        return value

    def validate_destination_facility_id(self, value):
        if not Facility.objects.filter(pk=value, is_active=True).exists():
            raise serializers.ValidationError("Select a valid receiving healthcare facility.")
        return value


class ReferralStatusSerializer(serializers.Serializer):
    status = serializers.ChoiceField(
        choices=[
            "issued",
            "acknowledged",
            "accepted",
            "rejected",
            "patient_attended",
            "treatment_completed",
            "did_not_attend",
            "closed",
        ]
    )
    rejection_reason = serializers.CharField(required=False, allow_blank=True, default="")


class CounterReferralCreateSerializer(serializers.Serializer):
    receiving_clinician_name = serializers.CharField(max_length=140)
    final_diagnosis = serializers.CharField(max_length=200)
    treatment_provided = serializers.CharField(min_length=3)
    phc_follow_up_plan = serializers.CharField(min_length=3)
    outcome_status = serializers.CharField(max_length=40, default="stabilised_for_phc_followup")
