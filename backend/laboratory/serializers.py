from rest_framework import serializers

from patients.models import Patient
from .models import LabRequest, LabResult


class LabResultSerializer(serializers.ModelSerializer):
    recorded_by_name = serializers.CharField(source="recorded_by.full_name", read_only=True)

    class Meta:
        model = LabResult
        fields = [
            "id",
            "result_value",
            "unit",
            "reference_range",
            "is_abnormal",
            "interpretation_notes",
            "recorded_by_name",
            "recorded_at",
        ]


class LabRequestReadSerializer(serializers.ModelSerializer):
    patient_number = serializers.CharField(source="patient.patient_number", read_only=True)
    patient_name = serializers.CharField(source="patient.full_name", read_only=True)
    facility_name = serializers.CharField(source="facility.name", read_only=True)
    facility_has_lab = serializers.BooleanField(source="facility.has_laboratory", read_only=True)
    requested_by_name = serializers.CharField(source="requested_by.full_name", read_only=True)
    status_label = serializers.CharField(source="get_status_display", read_only=True)
    result = LabResultSerializer(read_only=True)

    class Meta:
        model = LabRequest
        fields = [
            "id",
            "visit",
            "patient",
            "patient_number",
            "patient_name",
            "facility",
            "facility_name",
            "facility_has_lab",
            "requested_by_name",
            "test_code",
            "test_name",
            "priority",
            "status",
            "status_label",
            "external_lab_facility",
            "clinical_indication",
            "requested_at",
            "result",
        ]


class LabRequestCreateSerializer(serializers.Serializer):
    patient_id = serializers.UUIDField()
    test_code = serializers.CharField(max_length=32)
    test_name = serializers.CharField(max_length=140)
    priority = serializers.ChoiceField(choices=["urgent", "routine"], default="routine")
    clinical_indication = serializers.CharField(required=False, allow_blank=True, default="")
    external_lab_facility = serializers.CharField(required=False, allow_blank=True, default="", max_length=160)

    def validate_patient_id(self, value):
        if not Patient.objects.filter(pk=value, is_active=True).exists():
            raise serializers.ValidationError("Select an active registered patient.")
        return value


class LabStatusUpdateSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=["sample_collected", "in_progress", "cancelled"])


class LabResultCreateSerializer(serializers.Serializer):
    result_value = serializers.CharField(max_length=180)
    unit = serializers.CharField(required=False, allow_blank=True, default="", max_length=32)
    reference_range = serializers.CharField(required=False, allow_blank=True, default="", max_length=80)
    is_abnormal = serializers.BooleanField(default=False)
    interpretation_notes = serializers.CharField(required=False, allow_blank=True, default="")
