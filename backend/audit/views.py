from django.db.models import Q
from rest_framework import generics, serializers
from rest_framework.response import Response
from rest_framework.views import APIView
from authentication.permissions import HasRolePermission
from .models import AuditLog
from .services import verify_audit_chain


class AuditLogSerializer(serializers.ModelSerializer):
    actor_name = serializers.SerializerMethodField()
    facility_name = serializers.CharField(source="facility.name", read_only=True, default="")

    class Meta:
        model = AuditLog
        fields = [
            "id",
            "sequence_no",
            "actor_user",
            "actor_name",
            "actor_role",
            "facility",
            "facility_name",
            "action",
            "entity_type",
            "entity_id",
            "details",
            "ip_address",
            "prev_hash",
            "record_hash",
            "created_at",
        ]

    def get_actor_name(self, obj: AuditLog) -> str:
        if obj.actor_user:
            return obj.actor_user.full_name
        return "System / Unauthenticated"


class AuditLogListView(generics.ListAPIView):
    serializer_class = AuditLogSerializer
    permission_classes = [HasRolePermission]
    required_permission = "audit:read"

    def get_queryset(self):
        user = self.request.user
        qs = AuditLog.objects.select_related("actor_user", "facility").all()
        if not user.has_any_role({"system_admin", "lga_supervisor"}) and user.assignment_scope != "lga_wide":
            fac_ids = [f["id"] for f in user.get_assigned_facilities_list()]
            if fac_ids:
                qs = qs.filter(facility_id__in=fac_ids)
            else:
                qs = qs.none()

        q = self.request.query_params.get("q", "").strip()
        if q:
            qs = qs.filter(
                Q(action__icontains=q)
                | Q(entity_type__icontains=q)
                | Q(entity_id__icontains=q)
                | Q(actor_role__icontains=q)
                | Q(actor_user__first_name__icontains=q)
                | Q(actor_user__last_name__icontains=q)
                | Q(actor_user__email__icontains=q)
                | Q(facility__name__icontains=q)
            )
        action_f = self.request.query_params.get("action", "").strip()
        if action_f:
            qs = qs.filter(action=action_f)
        role_f = self.request.query_params.get("role", "").strip()
        if role_f:
            qs = qs.filter(actor_role=role_f)

        return qs[:200]


class AuditChainVerifyView(APIView):
    permission_classes = [HasRolePermission]
    required_permission = "audit:read"

    def get(self, request):
        return Response(verify_audit_chain())
