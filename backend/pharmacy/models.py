import uuid
from django.conf import settings
from django.db import models


class Drug(models.Model):
    CATEGORIES = [
        ("antimalarial", "Antimalarial"),
        ("antibiotic", "Antibiotic / Antimicrobial"),
        ("antihypertensive", "Antihypertensive"),
        ("antidiabetic", "Antidiabetic"),
        ("analgesic_antipyretic", "Analgesic / Antipyretic"),
        ("maternal_supplement", "Maternal & Antenatal Supplement"),
        ("ors_zinc", "ORS & Rehydration"),
        ("vaccine", "Vaccine & Cold-Chain Antigen"),
        ("consumable", "Medical Consumable"),
        ("other", "Other Essential Medicine"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    code = models.CharField(max_length=32, unique=True)
    generic_name = models.CharField(max_length=140)
    brand_name = models.CharField(max_length=140, blank=True, default="")
    category = models.CharField(max_length=40, choices=CATEGORIES)
    dosage_form = models.CharField(max_length=40)
    strength = models.CharField(max_length=60, blank=True, default="")
    unit = models.CharField(max_length=24, default="tablet")
    default_reorder_level = models.PositiveIntegerField(default=100)
    is_essential_medicine = models.BooleanField(default=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        db_table = "drugs"
        ordering = ["generic_name"]

    def __str__(self) -> str:
        return f"{self.generic_name} {self.strength}".strip()


class Supplier(models.Model):
    SUPPLIER_TYPES = [
        ("state_medical_store", "Kogi State Central Medical Store"),
        ("bhcpf_programme", "BHCPF Essential Supply"),
        ("national_immunisation", "National Cold Chain / NPHCDA"),
        ("approved_vendor", "Approved Pharmaceutical Supplier"),
        ("partner_ngo", "Health Development Partner"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=160)
    supplier_type = models.CharField(max_length=32, choices=SUPPLIER_TYPES)
    contact_person = models.CharField(max_length=120, blank=True, default="")
    phone = models.CharField(max_length=24, blank=True, default="")
    email = models.EmailField(blank=True, default="")
    address = models.TextField(blank=True, default="")
    is_active = models.BooleanField(default=True)

    class Meta:
        db_table = "suppliers"


class InventoryBatch(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    facility = models.ForeignKey("facilities.Facility", on_delete=models.PROTECT, related_name="inventory_batches")
    drug = models.ForeignKey(Drug, on_delete=models.PROTECT, related_name="batches")
    supplier = models.ForeignKey(Supplier, null=True, blank=True, on_delete=models.SET_NULL)
    batch_number = models.CharField(max_length=64)
    quantity_received = models.PositiveIntegerField()
    quantity_on_hand = models.PositiveIntegerField()
    reorder_threshold = models.PositiveIntegerField(default=50)
    expiry_date = models.DateField(db_index=True)
    received_date = models.DateField()
    received_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "inventory_batches"
        unique_together = [("facility", "drug", "batch_number")]
        ordering = ["expiry_date"]


class Prescription(models.Model):
    STATUS_CHOICES = [
        ("pending", "Pending Dispensing"),
        ("partially_dispensed", "Partially Dispensed"),
        ("dispensed", "Dispensed"),
        ("cancelled", "Cancelled"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    visit = models.ForeignKey("consultations.Visit", on_delete=models.PROTECT, related_name="prescriptions")
    patient = models.ForeignKey("patients.Patient", on_delete=models.PROTECT, related_name="prescriptions")
    facility = models.ForeignKey("facilities.Facility", on_delete=models.PROTECT, related_name="prescriptions")
    prescribed_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT)
    status = models.CharField(max_length=24, choices=STATUS_CHOICES, default="pending", db_index=True)
    clinical_notes = models.TextField(blank=True, default="")
    prescribed_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "prescriptions"
        ordering = ["-prescribed_at"]


class PrescriptionItem(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    prescription = models.ForeignKey(Prescription, on_delete=models.CASCADE, related_name="items")
    drug = models.ForeignKey(Drug, on_delete=models.PROTECT)
    dosage_instruction = models.CharField(max_length=160)
    frequency = models.CharField(max_length=64)
    duration_days = models.PositiveSmallIntegerField(default=3)
    quantity_prescribed = models.PositiveIntegerField()
    quantity_dispensed = models.PositiveIntegerField(default=0)

    class Meta:
        db_table = "prescription_items"


class DispensingRecord(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    prescription_item = models.ForeignKey(PrescriptionItem, on_delete=models.PROTECT, related_name="dispensings")
    inventory_batch = models.ForeignKey(InventoryBatch, on_delete=models.PROTECT, related_name="dispensings")
    dispensed_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT)
    quantity_dispensed = models.PositiveIntegerField()
    counselling_notes = models.TextField(blank=True, default="")
    dispensed_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "dispensing_records"


class StockTransaction(models.Model):
    TX_TYPES = [
        ("receipt", "Stock Receipt"),
        ("dispense", "Patient Dispensing"),
        ("adjustment", "Authorised Stock Adjustment"),
        ("expired_writeoff", "Expired Batch Write-Off"),
        ("transfer", "Inter-Facility Transfer"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    inventory_batch = models.ForeignKey(InventoryBatch, on_delete=models.PROTECT, related_name="transactions")
    transaction_type = models.CharField(max_length=24, choices=TX_TYPES)
    quantity_delta = models.IntegerField()
    reason = models.TextField(blank=True, default="")
    performed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="performed_stock_txs"
    )
    authorised_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="authorised_stock_txs"
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "stock_transactions"
        ordering = ["-created_at"]
