from datetime import date
from rest_framework import serializers

from .models import Drug, InventoryBatch, Prescription, PrescriptionItem, StockTransaction, Supplier


class DrugSerializer(serializers.ModelSerializer):
    category_label = serializers.CharField(source="get_category_display", read_only=True)

    class Meta:
        model = Drug
        fields = [
            "id",
            "code",
            "generic_name",
            "brand_name",
            "category",
            "category_label",
            "dosage_form",
            "strength",
            "unit",
            "default_reorder_level",
            "is_essential_medicine",
            "is_active",
        ]


class SupplierSerializer(serializers.ModelSerializer):
    supplier_type_label = serializers.CharField(source="get_supplier_type_display", read_only=True)

    class Meta:
        model = Supplier
        fields = [
            "id",
            "name",
            "supplier_type",
            "supplier_type_label",
            "contact_person",
            "phone",
            "email",
            "address",
            "is_active",
        ]


class InventoryBatchReadSerializer(serializers.ModelSerializer):
    drug_name = serializers.CharField(source="drug.__str__", read_only=True)
    drug_unit = serializers.CharField(source="drug.unit", read_only=True)
    supplier_name = serializers.CharField(source="supplier.name", read_only=True, default="")
    facility_name = serializers.CharField(source="facility.name", read_only=True)
    is_expired = serializers.SerializerMethodField()
    is_low_stock = serializers.SerializerMethodField()

    class Meta:
        model = InventoryBatch
        fields = [
            "id",
            "facility",
            "facility_name",
            "drug",
            "drug_name",
            "drug_unit",
            "supplier",
            "supplier_name",
            "batch_number",
            "quantity_received",
            "quantity_on_hand",
            "reorder_threshold",
            "expiry_date",
            "received_date",
            "is_expired",
            "is_low_stock",
        ]

    def get_is_expired(self, obj: InventoryBatch) -> bool:
        return obj.expiry_date <= date.today()

    def get_is_low_stock(self, obj: InventoryBatch) -> bool:
        return obj.quantity_on_hand <= obj.reorder_threshold


class StockReceiptSerializer(serializers.Serializer):
    drug_id = serializers.UUIDField()
    supplier_id = serializers.UUIDField(required=False, allow_null=True)
    batch_number = serializers.CharField(max_length=64)
    quantity_received = serializers.IntegerField(min_value=1, max_value=100000)
    reorder_threshold = serializers.IntegerField(min_value=0, default=50)
    expiry_date = serializers.DateField()
    received_date = serializers.DateField(required=False, default=date.today)

    def validate_expiry_date(self, value: date) -> date:
        if value <= date.today():
            raise serializers.ValidationError("Cannot receive an already-expired drug batch.")
        return value


class StockAdjustmentSerializer(serializers.Serializer):
    transaction_type = serializers.ChoiceField(choices=["adjustment", "expired_writeoff", "transfer"])
    quantity_delta = serializers.IntegerField()
    reason = serializers.CharField(min_length=5, max_length=400)


class PrescriptionItemReadSerializer(serializers.ModelSerializer):
    drug_name = serializers.CharField(source="drug.__str__", read_only=True)
    drug_unit = serializers.CharField(source="drug.unit", read_only=True)
    remaining_quantity = serializers.SerializerMethodField()

    class Meta:
        model = PrescriptionItem
        fields = [
            "id",
            "drug",
            "drug_name",
            "drug_unit",
            "dosage_instruction",
            "frequency",
            "duration_days",
            "quantity_prescribed",
            "quantity_dispensed",
            "remaining_quantity",
        ]

    def get_remaining_quantity(self, obj: PrescriptionItem) -> int:
        return max(obj.quantity_prescribed - obj.quantity_dispensed, 0)


class PrescriptionQueueSerializer(serializers.ModelSerializer):
    patient_number = serializers.CharField(source="patient.patient_number", read_only=True)
    patient_name = serializers.CharField(source="patient.full_name", read_only=True)
    prescribed_by_name = serializers.CharField(source="prescribed_by.full_name", read_only=True)
    items = PrescriptionItemReadSerializer(many=True, read_only=True)

    class Meta:
        model = Prescription
        fields = [
            "id",
            "patient",
            "patient_number",
            "patient_name",
            "prescribed_by_name",
            "status",
            "clinical_notes",
            "prescribed_at",
            "items",
        ]


class DispenseRequestSerializer(serializers.Serializer):
    prescription_item_id = serializers.UUIDField()
    quantity = serializers.IntegerField(min_value=1, max_value=1000)
    batch_id = serializers.UUIDField(required=False, allow_null=True)
    counselling_notes = serializers.CharField(required=False, allow_blank=True, default="")


class StockTransactionReadSerializer(serializers.ModelSerializer):
    drug_name = serializers.CharField(source="inventory_batch.drug.__str__", read_only=True)
    batch_number = serializers.CharField(source="inventory_batch.batch_number", read_only=True)
    performed_by_name = serializers.CharField(source="performed_by.full_name", read_only=True)

    class Meta:
        model = StockTransaction
        fields = [
            "id",
            "drug_name",
            "batch_number",
            "transaction_type",
            "quantity_delta",
            "reason",
            "performed_by_name",
            "created_at",
        ]
