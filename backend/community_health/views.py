from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from audit.services import record_audit_event
from community_health.models import CommunityOutreach, Household, HouseholdVisit
from community_health.serializers import (
    CommunityOutreachCompleteSerializer,
    CommunityOutreachCreateSerializer,
    CommunityOutreachReadSerializer,
    HouseholdCreateSerializer,
    HouseholdReadSerializer,
    HouseholdVisitCreateSerializer,
    HouseholdVisitReadSerializer,
)

COMMUNITY_READ_ROLES = {
    "chw",
    "nurse_midwife",
    "clinician",
    "records_officer",
    "phc_admin",
    "lga_supervisor",
    "system_admin",
}
COMMUNITY_WRITE_ROLES = {"chw", "nurse_midwife", "records_officer", "phc_admin"}


def _generate_household_code() -> str:
    year = timezone.localdate().year
    count = Household.objects.filter(household_code__startswith=f"HH-OKN-{year}-").count() + 1
    return f"HH-OKN-{year}-{count:04d}"


class HouseholdListAndCreateView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        if request.user.role not in COMMUNITY_READ_ROLES:
            return Response({"detail": "Role cannot access community household registry."}, status=status.HTTP_403_FORBIDDEN)

        if request.user.role in {"lga_supervisor", "system_admin"}:
            qs = Household.objects.all()
            total = qs.count()
            net_count = qs.filter(has_treated_mosquito_nets=True).count()
            return Response(
                {
                    "deidentified_mode": True,
                    "total_households": total,
                    "mosquito_net_coverage_pct": round((net_count / total) * 100, 1) if total else 0.0,
                    "total_visits": HouseholdVisit.objects.count(),
                    "results": [],
                }
            )

        if not request.user.facility_id:
            return Response({"detail": "Facility assignment required."}, status=status.HTTP_403_FORBIDDEN)

        qs = Household.objects.filter(facility_id=request.user.facility_id).select_related("facility", "registered_by")
        total = qs.count()
        net_count = qs.filter(has_treated_mosquito_nets=True).count()
        return Response(
            {
                "deidentified_mode": False,
                "total_households": total,
                "mosquito_net_coverage_pct": round((net_count / total) * 100, 1) if total else 0.0,
                "total_visits": HouseholdVisit.objects.filter(household__facility_id=request.user.facility_id).count(),
                "results": HouseholdReadSerializer(qs[:60], many=True).data,
            }
        )

    def post(self, request):
        if request.user.role not in COMMUNITY_WRITE_ROLES or not request.user.facility_id:
            return Response({"detail": "Only PHC community/clinical staff can register households."}, status=status.HTTP_403_FORBIDDEN)

        ser = HouseholdCreateSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        d = ser.validated_data

        household = Household.objects.create(
            household_code=_generate_household_code(),
            facility_id=request.user.facility_id,
            registered_by=request.user,
            ward=d["ward"],
            community=d["community"],
            head_of_household_name=d["head_of_household_name"],
            phone=d["phone"],
            address_landmark=d["address_landmark"],
            has_treated_mosquito_nets=d["has_treated_mosquito_nets"],
            water_source=d["water_source"],
            sanitation_type=d["sanitation_type"],
        )

        record_audit_event(
            actor=request.user,
            action="HOUSEHOLD_REGISTERED",
            entity_type="Household",
            entity_id=str(household.id),
            request=request,
            details={"household_code": household.household_code, "ward": household.ward},
        )
        return Response(HouseholdReadSerializer(household).data, status=status.HTTP_201_CREATED)


class OutreachListAndCreateView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        if request.user.role not in COMMUNITY_READ_ROLES:
            return Response({"detail": "Role cannot access outreach schedules."}, status=status.HTTP_403_FORBIDDEN)

        if request.user.role in {"lga_supervisor", "system_admin"}:
            qs = CommunityOutreach.objects.select_related("facility", "lead_chw").all()
        else:
            if not request.user.facility_id:
                return Response({"detail": "Facility assignment required."}, status=status.HTTP_403_FORBIDDEN)
            qs = CommunityOutreach.objects.filter(facility_id=request.user.facility_id).select_related("facility", "lead_chw")

        return Response(
            {
                "scheduled_count": qs.filter(status="scheduled").count(),
                "completed_count": qs.filter(status="completed").count(),
                "total_screened": sum(o.screened_count for o in qs),
                "results": CommunityOutreachReadSerializer(qs[:40], many=True).data,
            }
        )

    def post(self, request):
        if request.user.role not in {"chw", "nurse_midwife", "phc_admin"} or not request.user.facility_id:
            return Response({"detail": "Only CHWs, nurses, or PHC Admins can schedule outreaches."}, status=status.HTTP_403_FORBIDDEN)

        ser = CommunityOutreachCreateSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        d = ser.validated_data

        outreach = CommunityOutreach.objects.create(
            facility_id=request.user.facility_id,
            lead_chw=request.user,
            ward=d["ward"],
            community=d["community"],
            activity_type=d["activity_type"],
            title=d["title"],
            scheduled_date=d["scheduled_date"],
            summary_notes=d["summary_notes"],
        )

        record_audit_event(
            actor=request.user,
            action="OUTREACH_SCHEDULED",
            entity_type="CommunityOutreach",
            entity_id=str(outreach.id),
            request=request,
            details={"title": outreach.title, "ward": outreach.ward},
        )
        return Response(CommunityOutreachReadSerializer(outreach).data, status=status.HTTP_201_CREATED)


class OutreachCompleteView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        if request.user.role not in {"chw", "nurse_midwife", "phc_admin"} or not request.user.facility_id:
            return Response({"detail": "Insufficient permissions to complete outreach."}, status=status.HTTP_403_FORBIDDEN)

        outreach = get_object_or_404(CommunityOutreach, id=pk, facility_id=request.user.facility_id)
        ser = CommunityOutreachCompleteSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        d = ser.validated_data

        outreach.participants_count = d["participants_count"]
        outreach.screened_count = d["screened_count"]
        outreach.referrals_generated = d["referrals_generated"]
        if d["summary_notes"]:
            outreach.summary_notes = d["summary_notes"]
        outreach.status = "completed"
        outreach.save()

        record_audit_event(
            actor=request.user,
            action="OUTREACH_COMPLETED",
            entity_type="CommunityOutreach",
            entity_id=str(outreach.id),
            request=request,
            details={"screened_count": outreach.screened_count},
        )
        return Response(CommunityOutreachReadSerializer(outreach).data)


class HouseholdVisitListAndCreateView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        if request.user.role not in COMMUNITY_READ_ROLES:
            return Response({"detail": "Role cannot access household visits."}, status=status.HTTP_403_FORBIDDEN)

        if request.user.role in {"lga_supervisor", "system_admin"}:
            return Response({"deidentified_mode": True, "total_visits": HouseholdVisit.objects.count(), "results": []})

        qs = HouseholdVisit.objects.filter(household__facility_id=request.user.facility_id).select_related(
            "household", "chw"
        )
        return Response(
            {
                "deidentified_mode": False,
                "total_visits": qs.count(),
                "results": HouseholdVisitReadSerializer(qs[:40], many=True).data,
            }
        )

    def post(self, request):
        if request.user.role not in {"chw", "nurse_midwife", "phc_admin"} or not request.user.facility_id:
            return Response({"detail": "Only CHWs, nurses, or PHC Admins can log household visits."}, status=status.HTTP_403_FORBIDDEN)

        ser = HouseholdVisitCreateSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        d = ser.validated_data

        household = get_object_or_404(Household, id=d["household_id"], facility_id=request.user.facility_id)
        visit = HouseholdVisit.objects.create(
            household=household,
            chw=request.user,
            visit_date=d["visit_date"],
            purpose=d["purpose"],
            pregnant_women_identified=d["pregnant_women_identified"],
            under_five_children_checked=d["under_five_children_checked"],
            findings=d["findings"],
            follow_up_required=d["follow_up_required"],
        )

        record_audit_event(
            actor=request.user,
            action="HOUSEHOLD_VISIT_LOGGED",
            entity_type="HouseholdVisit",
            entity_id=str(visit.id),
            request=request,
            details={"household_code": household.household_code},
        )
        return Response(HouseholdVisitReadSerializer(visit).data, status=status.HTTP_201_CREATED)
