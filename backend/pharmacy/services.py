"""
Pharmacy FEFO (First-Expired, First-Out) dispensing engine, batch expiry monitoring,
and Predictive Drug Stock Management (HOD Section 2.3D & 4.6).
"""
from datetime import timedelta
from typing import Any

from django.db import transaction
from django.db.models import Sum
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from recommendations.models import PreventiveAlert, RecommendationRule
from .models import DispensingRecord, Drug, InventoryBatch, PrescriptionItem, StockTransaction

LOW_STOCK_RULE_CODE = "RULE_DRUG_LOW_STOCK"


def dispense_prescription_item_fefo(
    *,
    item: PrescriptionItem,
    quantity: int,
    pharmacist,
    counselling_notes: str = "",
    preferred_batch_id=None,
) -> list[DispensingRecord]:
    """
    Dispenses `quantity` units for `item` using strict FEFO (earliest non-expired batch first).
    Blocks dispensing from expired batches and raises low-stock alerts if reorder level is crossed.
    """
    remaining_to_fulfill = item.quantity_prescribed - item.quantity_dispensed
    if quantity <= 0:
        raise ValidationError({"quantity": "Dispense quantity must be greater than zero."})
    if quantity > remaining_to_fulfill:
        raise ValidationError(
            {"quantity": f"Cannot dispense {quantity}; only {remaining_to_fulfill} unit(s) remain on prescription."}
        )

    today = timezone.localdate()
    facility = item.prescription.facility
    drug = item.drug

    with transaction.atomic():
        batches_qs = InventoryBatch.objects.select_for_update().filter(
            facility=facility,
            drug=drug,
            quantity_on_hand__gt=0,
            expiry_date__gt=today,
        )
        if preferred_batch_id:
            preferred = InventoryBatch.objects.select_for_update().filter(pk=preferred_batch_id, facility=facility, drug=drug).first()
            if not preferred:
                raise ValidationError({"batch_id": "Selected batch does not belong to this facility and drug."})
            if preferred.expiry_date <= today:
                raise ValidationError({"batch_id": f"Batch {preferred.batch_number} is expired ({preferred.expiry_date}) and cannot be dispensed."})
            batches = [preferred, *list(batches_qs.exclude(pk=preferred.pk).order_by("expiry_date"))]
        else:
            batches = list(batches_qs.order_by("expiry_date"))

        total_available = sum(b.quantity_on_hand for b in batches)
        if total_available < quantity:
            raise ValidationError(
                {
                    "quantity": (
                        f"Insufficient non-expired stock for {drug.generic_name}: "
                        f"requested {quantity}, available {total_available}."
                    )
                }
            )

        need = quantity
        records: list[DispensingRecord] = []
        for batch in batches:
            if need <= 0:
                break
            take = min(batch.quantity_on_hand, need)
            batch.quantity_on_hand -= take
            batch.save(update_fields=["quantity_on_hand"])

            disp = DispensingRecord.objects.create(
                prescription_item=item,
                inventory_batch=batch,
                dispensed_by=pharmacist,
                quantity_dispensed=take,
                counselling_notes=counselling_notes.strip(),
            )
            StockTransaction.objects.create(
                inventory_batch=batch,
                transaction_type="dispense",
                quantity_delta=-take,
                reason=f"Dispensed for prescription {item.prescription_id}",
                performed_by=pharmacist,
            )
            records.append(disp)
            need -= take

        item.quantity_dispensed += quantity
        item.save(update_fields=["quantity_dispensed"])

        rx = item.prescription
        all_items = list(rx.items.all())
        if all(it.quantity_dispensed >= it.quantity_prescribed for it in all_items):
            rx.status = "dispensed"
        elif any(it.quantity_dispensed > 0 for it in all_items):
            rx.status = "partially_dispensed"
        rx.save(update_fields=["status"])

        # Check low-stock threshold across facility for this drug
        new_total = (
            InventoryBatch.objects.filter(facility=facility, drug=drug, expiry_date__gt=today).aggregate(
                total=Sum("quantity_on_hand")
            )["total"]
            or 0
        )
        if new_total <= drug.default_reorder_level:
            rule = RecommendationRule.objects.filter(code=LOW_STOCK_RULE_CODE, is_active=True).first()
            if rule and not PreventiveAlert.objects.filter(
                facility=facility,
                rule=rule,
                status="open",
                title__icontains=drug.generic_name,
            ).exists():
                PreventiveAlert.objects.create(
                    facility=facility,
                    rule=rule,
                    severity="high",
                    title=f"Low Stock Alert: {drug.generic_name}",
                    trigger_evidence=(
                        f"Remaining non-expired stock at {facility.name} is {new_total} {drug.unit}(s) "
                        f"(reorder threshold: {drug.default_reorder_level})."
                    ),
                    recommended_action=rule.recommendation_template,
                )

    return records


def compute_predictive_stock_report(facility) -> dict[str, Any]:
    """
    Analyses 30-day rolling drug consumption to estimate days until stock-out
    and surfaces near-expiry (<= 90 days) & expired batches (HOD Section 4.6).
    """
    today = timezone.localdate()
    thirty_days_ago = timezone.now() - timedelta(days=30)
    ninety_days = today + timedelta(days=90)

    batches_qs = InventoryBatch.objects.select_related("drug", "supplier")
    if facility is not None:
        batches_qs = batches_qs.filter(facility=facility)

    expired_batches = []
    near_expiry_batches = []
    drug_stock_map: dict[str, dict[str, Any]] = {}

    for b in batches_qs:
        if b.quantity_on_hand > 0 and b.expiry_date <= today:
            expired_batches.append(
                {
                    "id": str(b.id),
                    "drug_name": str(b.drug),
                    "batch_number": b.batch_number,
                    "quantity_on_hand": b.quantity_on_hand,
                    "expiry_date": b.expiry_date.isoformat(),
                }
            )
            continue

        if b.quantity_on_hand > 0 and b.expiry_date <= ninety_days:
            near_expiry_batches.append(
                {
                    "id": str(b.id),
                    "drug_name": str(b.drug),
                    "batch_number": b.batch_number,
                    "quantity_on_hand": b.quantity_on_hand,
                    "expiry_date": b.expiry_date.isoformat(),
                    "days_to_expiry": (b.expiry_date - today).days,
                }
            )

        key = str(b.drug_id)
        if key not in drug_stock_map:
            drug_stock_map[key] = {
                "drug_id": key,
                "drug_code": b.drug.code,
                "drug_name": str(b.drug),
                "unit": b.drug.unit,
                "reorder_level": b.drug.default_reorder_level,
                "available_stock": 0,
            }
        drug_stock_map[key]["available_stock"] += b.quantity_on_hand

    # Aggregate 30-day dispensed quantities per drug
    tx_qs = StockTransaction.objects.filter(transaction_type="dispense", created_at__gte=thirty_days_ago)
    if facility is not None:
        tx_qs = tx_qs.filter(inventory_batch__facility=facility)

    consumed_by_drug = {
        str(row["inventory_batch__drug_id"]): abs(int(row["total"] or 0))
        for row in tx_qs.values("inventory_batch__drug_id").annotate(total=Sum("quantity_delta"))
    }

    predictions = []
    low_stock_count = 0
    critical_stockout_count = 0

    for drug_id, info in drug_stock_map.items():
        consumed_30d = consumed_by_drug.get(drug_id, 0)
        avg_daily = round(consumed_30d / 30.0, 2)
        days_left = round(info["available_stock"] / avg_daily, 1) if avg_daily > 0 else None
        is_low = info["available_stock"] <= info["reorder_level"]

        if is_low:
            low_stock_count += 1
        if days_left is not None and days_left <= 14:
            status_flag = "CRITICAL_REORDER"
            critical_stockout_count += 1
        elif is_low:
            status_flag = "LOW_STOCK"
        else:
            status_flag = "ADEQUATE"

        predictions.append(
            {
                **info,
                "consumed_last_30_days": consumed_30d,
                "avg_daily_consumption": avg_daily,
                "estimated_days_to_stockout": days_left,
                "stock_status": status_flag,
            }
        )

    predictions.sort(
        key=lambda x: (
            0 if x["stock_status"] == "CRITICAL_REORDER" else 1 if x["stock_status"] == "LOW_STOCK" else 2,
            x["estimated_days_to_stockout"] if x["estimated_days_to_stockout"] is not None else 9999,
        )
    )

    return {
        "low_stock_drugs_count": low_stock_count,
        "critical_stockout_warnings": critical_stockout_count,
        "near_expiry_count": len(near_expiry_batches),
        "expired_count": len(expired_batches),
        "predictions": predictions,
        "near_expiry_batches": near_expiry_batches,
        "expired_batches": expired_batches,
    }
