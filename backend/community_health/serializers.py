from rest_framework import serializers
from community_health.models import CommunityOutreach, Household, HouseholdVisit


class HouseholdReadSerializer(serializers.ModelSerializer):
    facility_name = serializers.CharField(source="facility.name", read_only=True)
    registered_by_name = serializers.SerializerMethodField()
    visits_count = serializers.SerializerMethodField()

    class Meta:
        model = Household
        fields = [
            "id",
            "household_code",
            "facility",
            "facility_name",
            "registered_by_name",
            "ward",
            "community",
            "head_of_household_name",
            "phone",
            "address_landmark",
            "has_treated_mosquito_nets",
            "water_source",
            "sanitation_type",
            "visits_count",
            "created_at",
        ]

    def get_registered_by_name(self, obj: Household) -> str:
        return obj.registered_by.full_name if obj.registered_by else "System"

    def get_visits_count(self, obj: Household) -> int:
        return obj.visits.count()


class HouseholdCreateSerializer(serializers.Serializer):
    ward = serializers.CharField(max_length=80)
    community = serializers.CharField(max_length=120)
    head_of_household_name = serializers.CharField(max_length=140)
    phone = serializers.CharField(max_length=24, required=False, allow_blank=True, default="")
    address_landmark = serializers.CharField(required=False, allow_blank=True, default="")
    has_treated_mosquito_nets = serializers.BooleanField(required=False, default=False)
    water_source = serializers.CharField(max_length=64, required=False, allow_blank=True, default="")
    sanitation_type = serializers.CharField(max_length=64, required=False, allow_blank=True, default="")


class CommunityOutreachReadSerializer(serializers.ModelSerializer):
    facility_name = serializers.CharField(source="facility.name", read_only=True)
    lead_chw_name = serializers.SerializerMethodField()
    activity_type_label = serializers.CharField(source="get_activity_type_display", read_only=True)
    status_label = serializers.CharField(source="get_status_display", read_only=True)

    class Meta:
        model = CommunityOutreach
        fields = [
            "id",
            "facility",
            "facility_name",
            "lead_chw_name",
            "ward",
            "community",
            "activity_type",
            "activity_type_label",
            "title",
            "scheduled_date",
            "status",
            "status_label",
            "participants_count",
            "screened_count",
            "referrals_generated",
            "summary_notes",
            "created_at",
        ]

    def get_lead_chw_name(self, obj: CommunityOutreach) -> str:
        return obj.lead_chw.full_name if obj.lead_chw else "Unassigned"


class CommunityOutreachCreateSerializer(serializers.Serializer):
    ward = serializers.CharField(max_length=80)
    community = serializers.CharField(max_length=120)
    activity_type = serializers.ChoiceField(choices=[c[0] for c in CommunityOutreach.ACTIVITY_TYPES])
    title = serializers.CharField(max_length=180)
    scheduled_date = serializers.DateField()
    summary_notes = serializers.CharField(required=False, allow_blank=True, default="")


class CommunityOutreachCompleteSerializer(serializers.Serializer):
    participants_count = serializers.IntegerField(min_value=0)
    screened_count = serializers.IntegerField(min_value=0)
    referrals_generated = serializers.IntegerField(min_value=0, required=False, default=0)
    summary_notes = serializers.CharField(required=False, allow_blank=True, default="")


class HouseholdVisitReadSerializer(serializers.ModelSerializer):
    household_code = serializers.CharField(source="household.household_code", read_only=True)
    head_of_household_name = serializers.CharField(source="household.head_of_household_name", read_only=True)
    ward = serializers.CharField(source="household.ward", read_only=True)
    chw_name = serializers.SerializerMethodField()

    class Meta:
        model = HouseholdVisit
        fields = [
            "id",
            "household",
            "household_code",
            "head_of_household_name",
            "ward",
            "chw_name",
            "visit_date",
            "purpose",
            "pregnant_women_identified",
            "under_five_children_checked",
            "findings",
            "follow_up_required",
            "created_at",
        ]

    def get_chw_name(self, obj: HouseholdVisit) -> str:
        return obj.chw.full_name if obj.chw else "CHW"


class HouseholdVisitCreateSerializer(serializers.Serializer):
    household_id = serializers.UUIDField()
    visit_date = serializers.DateField()
    purpose = serializers.CharField(max_length=120)
    pregnant_women_identified = serializers.IntegerField(min_value=0, required=False, default=0)
    under_five_children_checked = serializers.IntegerField(min_value=0, required=False, default=0)
    findings = serializers.CharField(required=False, allow_blank=True, default="")
    follow_up_required = serializers.BooleanField(required=False, default=False)
