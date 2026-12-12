from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import permissions, serializers, status
from rest_framework.response import Response
from rest_framework.views import APIView

from audit.services import record_audit_event
from authentication.models import User, UserRole
from notifications.services import dispatch_event_notification
from patients.models import Patient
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


class FollowUpTaskSerializer(serializers.ModelSerializer):
    patient_name = serializers.CharField(source="patient.full_name", read_only=True)
    patient_number = serializers.CharField(source="patient.patient_number", read_only=True)
    assigned_to_name = serializers.SerializerMethodField()
    task_type_label = serializers.CharField(source="get_task_type_display", read_only=True)
    status_label = serializers.CharField(source="get_status_display", read_only=True)
    is_overdue = serializers.SerializerMethodField()

    class Meta:
        model = FollowUpTask
        fields = [
            "id",
            "patient",
            "patient_name",
            "patient_number",
            "facility",
            "assigned_to",
            "assigned_to_name",
            "task_type",
            "task_type_label",
            "priority",
            "reason",
            "due_date",
            "status",
            "status_label",
            "outcome_notes",
            "is_overdue",
            "completed_at",
            "created_at",
        ]

    def get_assigned_to_name(self, obj: FollowUpTask) -> str:
        return obj.assigned_to.full_name if obj.assigned_to else "Unassigned"

    def get_is_overdue(self, obj: FollowUpTask) -> bool:
        from datetime import date as _date

        due = obj.due_date
        if isinstance(due, str):
            try:
                due = _date.fromisoformat(due)
            except ValueError:
                return False
        return obj.status in ("pending", "in_progress") and due < timezone.localdate()


class FollowUpTaskListCreateView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user = request.user
        if user.role == UserRole.PATIENT:
            qs = FollowUpTask.objects.filter(patient__portal_user=user).select_related("patient", "assigned_to")
        elif user.role in {"lga_supervisor", "system_admin"}:
            qs = FollowUpTask.objects.all()
            return Response(
                {
                    "deidentified_mode": True,
                    "pending_count": qs.filter(status__in=["pending", "in_progress"]).count(),
                    "overdue_count": qs.filter(status__in=["pending", "in_progress"], due_date__lt=timezone.localdate()).count(),
                    "completed_count": qs.filter(status="completed").count(),
                    "results": [],
                }
            )
        elif user.role in REC_READ_ROLES and user.facility_id:
            qs = FollowUpTask.objects.filter(facility_id=user.facility_id).select_related("patient", "assigned_to")
        else:
            return Response({"detail": "Role cannot view follow-up tasks."}, status=status.HTTP_403_FORBIDDEN)

        status_f = request.query_params.get("status", "").strip()
        if status_f:
            qs = qs.filter(status=status_f)
        patient_id = request.query_params.get("patient_id", "").strip()
        if patient_id:
            qs = qs.filter(patient_id=patient_id)
        if request.query_params.get("overdue") == "1":
            qs = qs.filter(status__in=["pending", "in_progress"], due_date__lt=timezone.localdate())

        today = timezone.localdate()
        return Response(
            {
                "deidentified_mode": False,
                "pending_count": qs.filter(status__in=["pending", "in_progress"]).count(),
                "overdue_count": qs.filter(status__in=["pending", "in_progress"], due_date__lt=today).count(),
                "completed_count": qs.filter(status="completed").count(),
                "results": FollowUpTaskSerializer(qs[:80], many=True).data,
            }
        )

    def post(self, request):
        user = request.user
        if user.role not in {"clinician", "nurse_midwife", "chw", "pharmacist", "phc_admin"} or not user.facility_id:
            return Response({"detail": "Insufficient permissions to schedule follow-up."}, status=status.HTTP_403_FORBIDDEN)

        patient_id = str(request.data.get("patient_id", "")).strip()
        patient = get_object_or_404(Patient, id=patient_id, primary_facility_id=user.facility_id, is_active=True)

        task_type = str(request.data.get("task_type", "chronic_disease_review")).strip()
        valid_types = {c[0] for c in FollowUpTask.TASK_TYPES}
        if task_type not in valid_types:
            task_type = "chronic_disease_review"

        priority = str(request.data.get("priority", "normal")).strip()
        if priority not in {"high", "normal", "low"}:
            priority = "normal"

        reason = str(request.data.get("reason", "")).strip()
        due_date = str(request.data.get("due_date", "")).strip() or str(timezone.localdate())
        if not reason:
            return Response({"detail": "reason is required."}, status=status.HTTP_400_BAD_REQUEST)

        assigned_to = None
        assigned_to_id = str(request.data.get("assigned_to", "")).strip()
        if assigned_to_id:
            assigned_to = User.objects.filter(id=assigned_to_id, facility_id=user.facility_id, is_active=True).first()

        task = FollowUpTask.objects.create(
            patient=patient,
            facility_id=user.facility_id,
            assigned_to=assigned_to,
            task_type=task_type,
            priority=priority,
            reason=reason,
            due_date=due_date,
        )

        if patient.portal_user:
            dispatch_event_notification(
                notification_type="follow_up_scheduled",
                subject="Care Follow-Up Reminder Scheduled",
                message=f"A follow-up ({task.get_task_type_display()}) is scheduled for {task.due_date}: {reason}",
                recipient_user=patient.portal_user,
                patient=patient,
                action_url="/patient/appointments",
                dedup_key=f"followup:{task.id}:patient",
                send_sms=bool(patient.phone),
            )
        if assigned_to and assigned_to.id != user.id:
            dispatch_event_notification(
                notification_type="follow_up_assigned",
                subject=f"Follow-Up Assigned: {patient.full_name}",
                message=f"You were assigned a {priority} priority follow-up due {task.due_date}: {reason}",
                recipient_user=assigned_to,
                patient=patient,
                action_url="/analytics",
                dedup_key=f"followup:{task.id}:staff:{assigned_to.id}",
            )

        record_audit_event(
            actor=user,
            action="FOLLOWUP_TASK_CREATED",
            entity_type="FollowUpTask",
            entity_id=str(task.id),
            request=request,
            details={"patient_number": patient.patient_number, "due_date": str(task.due_date)},
        )
        return Response(FollowUpTaskSerializer(task).data, status=status.HTTP_201_CREATED)


class FollowUpTaskDetailView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def patch(self, request, pk):
        user = request.user
        if user.role not in {"clinician", "nurse_midwife", "chw", "pharmacist", "phc_admin"} or not user.facility_id:
            return Response({"detail": "Insufficient permissions to update follow-up."}, status=status.HTTP_403_FORBIDDEN)

        task = get_object_or_404(
            FollowUpTask.objects.select_related("patient", "assigned_to"), id=pk, facility_id=user.facility_id
        )
        changed = []

        if "status" in request.data and request.data["status"] in {"pending", "in_progress", "completed", "unreachable"}:
            task.status = request.data["status"]
            changed.append("status")
            if task.status == "completed" and not task.completed_at:
                task.completed_at = timezone.now()
                changed.append("completed_at")

        if "due_date" in request.data and str(request.data["due_date"]).strip():
            task.due_date = str(request.data["due_date"]).strip()
            changed.append("due_date")

        if "priority" in request.data and request.data["priority"] in {"high", "normal", "low"}:
            task.priority = request.data["priority"]
            changed.append("priority")

        if "outcome_notes" in request.data:
            task.outcome_notes = str(request.data["outcome_notes"]).strip()
            changed.append("outcome_notes")

        if "assigned_to" in request.data:
            aid = str(request.data["assigned_to"] or "").strip()
            task.assigned_to = (
                User.objects.filter(id=aid, facility_id=user.facility_id, is_active=True).first() if aid else None
            )
            changed.append("assigned_to")

        if request.data.get("escalate"):
            task.priority = "high"
            if "priority" not in changed:
                changed.append("priority")
            clinicians = User.objects.filter(
                facility_id=user.facility_id, role__in=[UserRole.CLINICIAN, UserRole.PHC_ADMIN], is_active=True
            )[:5]
            for c in clinicians:
                dispatch_event_notification(
                    notification_type="follow_up_escalated",
                    subject=f"Escalated Overdue Follow-Up: {task.patient.full_name}",
                    message=f"Follow-up ({task.get_task_type_display()}) due {task.due_date} was escalated: {task.reason}",
                    recipient_user=c,
                    patient=task.patient,
                    action_url="/analytics",
                    dedup_key=f"followup:{task.id}:escalate:{c.id}",
                )

        if changed:
            task.save(update_fields=changed)

        record_audit_event(
            actor=user,
            action="FOLLOWUP_TASK_UPDATED",
            entity_type="FollowUpTask",
            entity_id=str(task.id),
            request=request,
            details={"changed": changed, "status": task.status},
        )
        return Response(FollowUpTaskSerializer(task).data)
