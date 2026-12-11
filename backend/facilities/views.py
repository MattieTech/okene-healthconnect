from rest_framework import generics, permissions
from rest_framework.exceptions import PermissionDenied
from audit.services import record_audit_event
from .models import Facility, ServiceCatalogue
from .serializers import FacilitySerializer, ServiceCatalogueSerializer


class FacilityListView(generics.ListAPIView):
    """Publicly accessible directory of participating Okene PHCs and referral centres."""

    serializer_class = FacilitySerializer
    permission_classes = [permissions.AllowAny]

    def get_queryset(self):
        qs = Facility.objects.filter(is_active=True)
        ward = self.request.query_params.get("ward", "").strip()
        tier = self.request.query_params.get("tier", "").strip()
        only_phc = self.request.query_params.get("only_phc", "").lower() in ("1", "true")
        if ward:
            qs = qs.filter(ward__icontains=ward)
        if tier:
            qs = qs.filter(facility_tier=tier)
        if only_phc:
            qs = qs.filter(is_referral_destination=False)
        return qs


class FacilityDetailUpdateView(generics.RetrieveUpdateAPIView):
    """Retrieve facility details publicly; restrict updates to System Admin or the facility's PHC Admin."""

    queryset = Facility.objects.all()
    serializer_class = FacilitySerializer

    def get_permissions(self):
        if self.request.method in permissions.SAFE_METHODS:
            return [permissions.AllowAny()]
        return [permissions.IsAuthenticated()]

    def perform_update(self, serializer):
        user = self.request.user
        facility = self.get_object()
        if user.role == "system_admin" or (user.role == "phc_admin" and user.facility_id == facility.id):
            updated = serializer.save()
            record_audit_event(
                request=self.request,
                actor=user,
                action="FACILITY_UPDATED",
                entity_type="Facility",
                entity_id=str(updated.id),
                facility=updated,
                details={"name": updated.name},
            )
            return
        raise PermissionDenied("Only a System Administrator or this facility's PHC Administrator can update settings.")


class ServiceCatalogueListView(generics.ListAPIView):
    queryset = ServiceCatalogue.objects.filter(is_active=True)
    serializer_class = ServiceCatalogueSerializer
    permission_classes = [permissions.AllowAny]
