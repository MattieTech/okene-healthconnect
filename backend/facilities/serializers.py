from rest_framework import serializers
from .models import Facility, ServiceCatalogue


class FacilitySerializer(serializers.ModelSerializer):
    facility_tier_label = serializers.CharField(source="get_facility_tier_display", read_only=True)
    capabilities = serializers.SerializerMethodField()

    class Meta:
        model = Facility
        fields = [
            "id",
            "code",
            "name",
            "ward",
            "lga",
            "state",
            "facility_tier",
            "facility_tier_label",
            "address",
            "phone",
            "operating_hours",
            "has_laboratory",
            "has_delivery_services",
            "has_pharmacy",
            "has_immunisation",
            "has_telehealth",
            "has_hiv_tb_services",
            "is_referral_destination",
            "is_active",
            "capabilities",
        ]
        read_only_fields = ["id", "code"]

    def get_capabilities(self, obj: Facility) -> list[str]:
        items = ["General Outpatient", "Antenatal Care"]
        if obj.has_immunisation:
            items.append("Child Immunisation & Growth")
        if obj.has_delivery_services:
            items.append("Maternity & Delivery")
        if obj.has_pharmacy:
            items.append("Essential Drugs & Pharmacy")
        if obj.has_laboratory:
            items.append("Diagnostic Laboratory")
        if obj.has_hiv_tb_services:
            items.append("TB & Confidential Care")
        if obj.has_telehealth:
            items.append("Remote Follow-Up")
        return items


class ServiceCatalogueSerializer(serializers.ModelSerializer):
    category_label = serializers.CharField(source="get_category_display", read_only=True)

    class Meta:
        model = ServiceCatalogue
        fields = [
            "id",
            "code",
            "name",
            "category",
            "category_label",
            "queue_prefix",
            "default_duration_mins",
            "requires_capability",
            "description",
            "is_active",
        ]
