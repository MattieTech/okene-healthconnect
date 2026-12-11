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
        if user.role == "phc_admin" and user.facility_id:
            qs = qs.filter(facility_id=user.facility_id)
        return qs[:100]


class AuditChainVerifyView(APIView):
    permission_classes = [HasRolePermission]
    required_permission = "audit:read"

    def get(self, request):
        return Response(verify_audit_chain())
