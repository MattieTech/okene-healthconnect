from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import permissions, serializers, status
from rest_framework.response import Response
from rest_framework.views import APIView

from audit.services import record_audit_event
from recommendations.models import FollowUpTask, PreventiveAlert, RecommendationRule
from recommendations.services import evaluate_ml_and_predictive_stock, run_preventive_rule_engine

REC_READ_ROLES = {"clinician", "nurse_midwife", "chw", "pharmacist", "phc_admin", "lga_supervisor", "system_admin"}
RULE_CONFIG_ROLES = {"clinician", "phc_admin", "system_admin"}
ALERT_REVIEW_ROLES = {"clinician", "nurse_midwife", "phc_admin", "pharmacist"}


class RecommendationRuleSerializer(serializers.ModelSerializer):
    category_label = serializers.CharField(source="get_category_display", read_only=True)
    severity_label = serializers.CharField(source="get_severity_display", read_only=True)

    class Meta:
        model = RecommendationRule
        fields = [
            "code",
            "name",
            "category",
            "category_label",
            "severity",
            "severity_label",
            "threshold_config",
            "recommendation_template",
            "approved_by_role",
            "is_active",
            "updated_at",
        ]


class PreventiveAlertSerializer(serializers.ModelSerializer):
    rule_name = serializers.CharField(source="rule.name", read_only=True)
    rule_category = serializers.CharField(source="rule.category", read_only=True)
    patient_name = serializers.SerializerMethodField()
    patient_number = serializers.SerializerMethodField()
    status_label = serializers.CharField(source="get_status_display", read_only=True)
    reviewed_by_name = serializers.SerializerMethodField()

    class Meta:
        model = PreventiveAlert
        fields = [
            "id",
            "patient",
            "patient_name",
            "patient_number",
            "facility",
            "rule",
            "rule_name",
            "rule_category",
            "severity",
            "title",
            "trigger_evidence",
            "recommended_action",
            "status",
            "status_label",
            "reviewed_by_name",
            "review_notes",
            "created_at",
            "resolved_at",
        ]

    def get_patient_name(self, obj: PreventiveAlert) -> str:
        return obj.patient.full_name if obj.patient else "Facility Inventory"

    def get_patient_number(self, obj: PreventiveAlert) -> str:
        return obj.patient.patient_number if obj.patient else "—"

    def get_reviewed_by_name(self, obj: PreventiveAlert) -> str:
        return obj.reviewed_by.full_name if obj.reviewed_by else ""


class RuleListView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        if request.user.role not in REC_READ_ROLES:
            return Response({"detail": "Role cannot view recommendation rules."}, status=status.HTTP_403_FORBIDDEN)
        qs = RecommendationRule.objects.all().order_by("category", "code")
        return Response({"results": RecommendationRuleSerializer(qs, many=True).data})


class RuleUpdateView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def patch(self, request, code):
        if request.user.role not in RULE_CONFIG_ROLES:
            return Response({"detail": "Only clinicians or administrators can configure clinical thresholds."}, status=status.HTTP_403_FORBIDDEN)

        rule = get_object_or_404(RecommendationRule, code=code)
        if "threshold_config" in request.data and isinstance(request.data["threshold_config"], dict):
            rule.threshold_config = request.data["threshold_config"]
        if "severity" in request.data:
            rule.severity = str(request.data["severity"])
        if "is_active" in request.data:
            rule.is_active = bool(request.data["is_active"])
        if "approved_by_role" in request.data and str(request.data["approved_by_role"]).strip():
            rule.approved_by_role = str(request.data["approved_by_role"]).strip()
        rule.save()

        record_audit_event(
            actor=request.user,
            action="RECOMMENDATION_RULE_UPDATED",
            entity_type="RecommendationRule",
            entity_id=rule.code,
            request=request,
            details={"threshold_config": rule.threshold_config, "is_active": rule.is_active},
        )
        return Response(RecommendationRuleSerializer(rule).data)


class AlertListView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        if request.user.role not in REC_READ_ROLES:
            return Response({"detail": "Role cannot view preventive alerts."}, status=status.HTTP_403_FORBIDDEN)

        if request.user.role in {"lga_supervisor", "system_admin"}:
            qs = PreventiveAlert.objects.all()
            return Response(
                {
                    "deidentified_mode": True,
                    "open_count": qs.filter(status="open").count(),
                    "reviewed_count": qs.filter(status__in=["reviewed_actioned", "assigned_followup"]).count(),
                    "results": [],
                }
            )

        if not request.user.facility_id:
            return Response({"detail": "Facility assignment required."}, status=status.HTTP_403_FORBIDDEN)

        qs = PreventiveAlert.objects.filter(facility_id=request.user.facility_id).select_related(
            "patient", "rule", "reviewed_by"
        )
        return Response(
            {
                "deidentified_mode": False,
                "open_count": qs.filter(status="open").count(),
                "reviewed_count": qs.filter(status__in=["reviewed_actioned", "assigned_followup"]).count(),
                "results": PreventiveAlertSerializer(qs[:60], many=True).data,
            }
        )


class EvaluateRulesView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        if request.user.role not in ALERT_REVIEW_ROLES or not request.user.facility_id:
            return Response({"detail": "Only facility clinical/admin staff can run rule evaluation."}, status=status.HTTP_403_FORBIDDEN)

        res = run_preventive_rule_engine(request.user.facility_id)
        record_audit_event(
            actor=request.user,
            action="PREVENTIVE_ENGINE_EVALUATED",
            entity_type="Facility",
            entity_id=str(request.user.facility_id),
            request=request,
            details=res,
        )
        return Response(res)


class AlertReviewView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        if request.user.role not in ALERT_REVIEW_ROLES or not request.user.facility_id:
            return Response({"detail": "Insufficient permissions to review alert."}, status=status.HTTP_403_FORBIDDEN)

        alert = get_object_or_404(PreventiveAlert, id=pk, facility_id=request.user.facility_id)
        new_status = str(request.data.get("status", "reviewed_actioned")).strip()
        if new_status not in {"reviewed_actioned", "assigned_followup", "dismissed_clinician"}:
            return Response({"detail": "Invalid review status."}, status=status.HTTP_400_BAD_REQUEST)

        notes = str(request.data.get("review_notes", "")).strip()
        alert.status = new_status
        alert.reviewed_by = request.user
        alert.review_notes = notes
        alert.resolved_at = timezone.now()
        alert.save()

        if new_status == "assigned_followup" and alert.patient_id:
            FollowUpTask.objects.create(
                patient_id=alert.patient_id,
                facility_id=request.user.facility_id,
                preventive_alert=alert,
                task_type="chronic_disease_review",
                priority="high" if alert.severity in {"high", "critical"} else "normal",
                reason=alert.title,
                due_date=timezone.localdate(),
            )

        record_audit_event(
            actor=request.user,
            action="PREVENTIVE_ALERT_REVIEWED",
            entity_type="PreventiveAlert",
            entity_id=str(alert.id),
            request=request,
            details={"status": new_status},
        )
        return Response(PreventiveAlertSerializer(alert).data)


class MlReadinessView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        if request.user.role not in REC_READ_ROLES:
            return Response({"detail": "Role cannot view predictive analytics."}, status=status.HTTP_403_FORBIDDEN)
        facility_id = None if request.user.role in {"lga_supervisor", "system_admin"} else request.user.facility_id
        return Response(evaluate_ml_and_predictive_stock(facility_id))
