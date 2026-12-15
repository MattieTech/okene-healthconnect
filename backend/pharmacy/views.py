from django.db import transaction
from django.shortcuts import get_object_or_404
from rest_framework import generics, permissions, status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from audit.services import record_audit_event
from authentication.models import User, UserRole
from authentication.permissions import HasRolePermission
from facilities.models import Facility
from .models import Drug, InventoryBatch, Prescription, PrescriptionItem, StockTransaction, Supplier
from .serializers import (
    DispenseRequestSerializer,
    DrugSerializer,
    InventoryBatchReadSerializer,
    PrescriptionQueueSerializer,
    StockAdjustmentSerializer,
    StockReceiptSerializer,
    StockTransactionReadSerializer,
    SupplierSerializer,
)
from .services import compute_predictive_stock_report, dispense_prescription_item_fefo


def _resolve_facility(user: User) -> Facility:
    fac = user.resolve_operating_facility()
    if not fac:
        raise PermissionDenied("No healthcare facility is currently assigned to your account.")
    return fac


class DrugListCreateView(generics.ListCreateAPIView):
    queryset = Drug.objects.filter(is_active=True)
    serializer_class = DrugSerializer

    def get_permissions(self):
        if self.request.method in permissions.SAFE_METHODS:
            return [HasRolePermission()]
        return [HasRolePermission()]

    required_permission = ["pharmacy:inventory", "prescriptions:write"]

    def perform_create(self, serializer):
        if not self.request.user.has_role_permission("pharmacy:inventory"):
            raise PermissionDenied("Only Pharmacy and Admin staff can register new essential medicines.")
        drug = serializer.save()
        record_audit_event(
            request=self.request,
            actor=self.request.user,
            action="DRUG_REGISTERED",
            entity_type="Drug",
            entity_id=str(drug.id),
            details={"code": drug.code, "generic_name": drug.generic_name},
        )


class SupplierListCreateView(generics.ListCreateAPIView):
    queryset = Supplier.objects.filter(is_active=True)
    serializer_class = SupplierSerializer
    permission_classes = [HasRolePermission]
    required_permission = "pharmacy:inventory"


class InventoryBatchListAndReceiveView(APIView):
    """
    GET /api/v1/pharmacy/inventory/ — List batches at facility ordered by FEFO expiry date.
    POST /api/v1/pharmacy/inventory/ — Record stock received into batch inventory.
    """

    permission_classes = [HasRolePermission]
    required_permission = "pharmacy:inventory"

    def get(self, request):
        user: User = request.user
        qs = InventoryBatch.objects.select_related("drug", "supplier", "facility").all()
        auth_fac_ids = user.get_authorized_facility_ids()
        if auth_fac_ids is not None:
            qs = qs.filter(facility_id__in=auth_fac_ids)
        return Response({"results": InventoryBatchReadSerializer(qs[:100], many=True).data})

    def post(self, request):
        user: User = request.user
        serializer = StockReceiptSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        v = serializer.validated_data

        drug = get_object_or_404(Drug, pk=v["drug_id"], is_active=True)
        supplier = Supplier.objects.filter(pk=v["supplier_id"]).first() if v.get("supplier_id") else None
        facility = _resolve_facility(user)

        with transaction.atomic():
            batch, created = InventoryBatch.objects.get_or_create(
                facility=facility,
                drug=drug,
                batch_number=v["batch_number"].strip(),
                defaults={
                    "supplier": supplier,
                    "quantity_received": v["quantity_received"],
                    "quantity_on_hand": v["quantity_received"],
                    "reorder_threshold": v["reorder_threshold"],
                    "expiry_date": v["expiry_date"],
                    "received_date": v["received_date"],
                    "received_by": user,
                },
            )
            if not created:
                batch.quantity_received += v["quantity_received"]
                batch.quantity_on_hand += v["quantity_received"]
                batch.save(update_fields=["quantity_received", "quantity_on_hand"])

            StockTransaction.objects.create(
                inventory_batch=batch,
                transaction_type="receipt",
                quantity_delta=v["quantity_received"],
                reason=f"Stock receipt from {supplier.name if supplier else 'Approved Store'}",
                performed_by=user,
            )
            record_audit_event(
                request=request,
                actor=user,
                facility=facility,
                action="PHARMACY_STOCK_RECEIVED",
                entity_type="InventoryBatch",
                entity_id=str(batch.id),
                details={"batch_number": batch.batch_number, "qty": v["quantity_received"]},
            )

        return Response(InventoryBatchReadSerializer(batch).data, status=status.HTTP_201_CREATED)


class StockAdjustmentView(APIView):
    """
    POST /api/v1/pharmacy/inventory/<uuid:batch_id>/adjust/
    Reason-coded stock adjustments & expired write-offs require PHC Admin / System Admin authorisation
    (HOD Section 4.6 viii).
    """

    permission_classes = [HasRolePermission]
    required_permission = "pharmacy:authorise_adjustment"

    def post(self, request, batch_id):
        user: User = request.user
        batch = get_object_or_404(InventoryBatch.objects.select_related("facility", "drug"), pk=batch_id)
        if user.facility_id and user.role != UserRole.SYSTEM_ADMIN and batch.facility_id != user.facility_id:
            raise PermissionDenied("Facility access boundary: batch belongs to another Okene PHC.")

        serializer = StockAdjustmentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        v = serializer.validated_data

        new_qty = batch.quantity_on_hand + v["quantity_delta"]
        if new_qty < 0:
            raise ValidationError({"quantity_delta": "Stock adjustment cannot result in negative batch balance."})

        with transaction.atomic():
            batch.quantity_on_hand = new_qty
            batch.save(update_fields=["quantity_on_hand"])
            StockTransaction.objects.create(
                inventory_batch=batch,
                transaction_type=v["transaction_type"],
                quantity_delta=v["quantity_delta"],
                reason=v["reason"].strip(),
                performed_by=user,
                authorised_by=user,
            )
            record_audit_event(
                request=request,
                actor=user,
                facility=batch.facility,
                action="PHARMACY_STOCK_ADJUSTED",
                entity_type="InventoryBatch",
                entity_id=str(batch.id),
                details={"delta": v["quantity_delta"], "reason": v["reason"].strip()},
            )

        return Response(InventoryBatchReadSerializer(batch).data)


class PrescriptionQueueView(APIView):
    """GET /api/v1/pharmacy/prescriptions/ — Lists electronic prescriptions for Pharmacist fulfilment."""

    permission_classes = [HasRolePermission]
    required_permission = ["prescriptions:read", "pharmacy:dispense"]

    def get(self, request):
        user: User = request.user
        qs = Prescription.objects.select_related("patient", "prescribed_by").prefetch_related("items__drug").all()
        if user.facility_id and user.role != UserRole.SYSTEM_ADMIN:
            qs = qs.filter(facility_id=user.facility_id)
        status_filter = request.query_params.get("status", "").strip()
        if status_filter:
            qs = qs.filter(status=status_filter)
        return Response({"results": PrescriptionQueueSerializer(qs[:50], many=True).data})


class DispensePrescriptionView(APIView):
    """POST /api/v1/pharmacy/prescriptions/dispense/ — Strict FEFO dispensing by Pharmacist."""

    permission_classes = [HasRolePermission]
    required_permission = "pharmacy:dispense"

    def post(self, request):
        user: User = request.user
        serializer = DispenseRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        v = serializer.validated_data

        item = get_object_or_404(
            PrescriptionItem.objects.select_related("prescription", "prescription__facility", "drug"),
            pk=v["prescription_item_id"],
        )
        if user.facility_id and item.prescription.facility_id != user.facility_id:
            raise PermissionDenied("Facility access boundary: prescription belongs to another Okene PHC.")

        records = dispense_prescription_item_fefo(
            item=item,
            quantity=v["quantity"],
            pharmacist=user,
            counselling_notes=v.get("counselling_notes", ""),
            preferred_batch_id=v.get("batch_id"),
        )
        record_audit_event(
            request=request,
            actor=user,
            facility=item.prescription.facility,
            action="DRUG_DISPENSED_FEFO",
            entity_type="PrescriptionItem",
            entity_id=str(item.id),
            details={"drug": str(item.drug), "quantity": v["quantity"], "batches_used": len(records)},
        )
        return Response(PrescriptionQueueSerializer(item.prescription).data)


class PharmacyPredictiveReportView(APIView):
    """
    GET /api/v1/pharmacy/reports/
    Returns Predictive Drug Stock-Out estimates, low-stock alerts, near-expiry batches, and recent transactions.
    """

    permission_classes = [HasRolePermission]
    required_permission = ["pharmacy:inventory", "analytics:facility", "analytics:lga"]

    def get(self, request):
        user: User = request.user
        facility = None if user.role in (UserRole.SYSTEM_ADMIN, UserRole.LGA_SUPERVISOR) else _resolve_facility(user)
        report = compute_predictive_stock_report(facility)

        tx_qs = StockTransaction.objects.select_related("inventory_batch__drug", "performed_by").all()
        if facility is not None:
            tx_qs = tx_qs.filter(inventory_batch__facility=facility)

        report["recent_transactions"] = StockTransactionReadSerializer(tx_qs[:25], many=True).data
        return Response(report)
