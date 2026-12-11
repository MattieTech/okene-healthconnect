from datetime import timedelta
from django.core.management import call_command
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from audit.services import verify_audit_chain
from facilities.models import Facility
from pharmacy.models import Drug, InventoryBatch, PrescriptionItem, StockTransaction
from recommendations.models import PreventiveAlert


class ModuleFPharmacyAndInventoryTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_okene_demo")

    def setUp(self):
        self.client = APIClient()
        self.today = timezone.localdate()

    def _auth_as(self, email: str):
        res = self.client.post(
            "/api/v1/auth/login/",
            {"identifier": email, "password": "OkeneHealth2026!"},
            format="json",
        )
        self.assertEqual(res.status_code, 200)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {res.json()['tokens']['access']}")

    def test_fefo_dispensing_blocks_expired_batch_and_triggers_low_stock_prediction(self):
        agassa = Facility.objects.get(code="OKN-AGASSA-PHC")
        aml_drug = Drug.objects.get(code="DRG-AML-5")

        # Create an expired batch (must NEVER be dispensed) and a nearer-expiry valid batch
        expired_batch = InventoryBatch.objects.create(
            facility=agassa,
            drug=aml_drug,
            batch_number="BATCH-EXPIRED-00",
            quantity_received=50,
            quantity_on_hand=50,
            expiry_date=self.today - timedelta(days=5),
            received_date=self.today - timedelta(days=180),
        )
        early_valid_batch = InventoryBatch.objects.create(
            facility=agassa,
            drug=aml_drug,
            batch_number="BATCH-FEFO-FIRST",
            quantity_received=20,
            quantity_on_hand=20,
            expiry_date=self.today + timedelta(days=30),
            received_date=self.today - timedelta(days=10),
        )

        # Reduce existing BATCH-AML-26C so total valid stock triggers low-stock after dispensing 30
        main_batch = InventoryBatch.objects.get(facility=agassa, drug=aml_drug, batch_number="BATCH-AML-26C")
        main_batch.quantity_on_hand = 120
        main_batch.save(update_fields=["quantity_on_hand"])

        rx_item = PrescriptionItem.objects.filter(drug=aml_drug).first()
        self._auth_as("pharmacist@demo.okenehealth.ng")

        # 1. Explicit expired batch selection must be rejected 400
        exp_res = self.client.post(
            "/api/v1/pharmacy/prescriptions/dispense/",
            {
                "prescription_item_id": str(rx_item.id),
                "quantity": 10,
                "batch_id": str(expired_batch.id),
            },
            format="json",
        )
        self.assertEqual(exp_res.status_code, 400)
        self.assertIn("expired", str(exp_res.json()).lower())

        # 2. Automatic FEFO dispense of 30 units -> consumes all 20 from early_valid_batch + 10 from main_batch
        disp_res = self.client.post(
            "/api/v1/pharmacy/prescriptions/dispense/",
            {
                "prescription_item_id": str(rx_item.id),
                "quantity": 30,
                "counselling_notes": "Take 1 tablet every morning with water.",
            },
            format="json",
        )
        self.assertEqual(disp_res.status_code, 200)
        self.assertEqual(disp_res.json()["status"], "dispensed")

        early_valid_batch.refresh_from_db()
        main_batch.refresh_from_db()
        self.assertEqual(early_valid_batch.quantity_on_hand, 0)
        self.assertEqual(main_batch.quantity_on_hand, 110)

        # Total remaining Amlodipine = 110 <= reorder threshold 150 -> RULE_DRUG_LOW_STOCK PreventiveAlert created!
        self.assertTrue(
            PreventiveAlert.objects.filter(facility=agassa, rule_id="RULE_DRUG_LOW_STOCK", title__icontains="Amlodipine").exists()
        )
        self.assertTrue(StockTransaction.objects.filter(transaction_type="dispense").exists())

        # 3. Predictive Stock Report computes 30-day consumption & near-expiry count
        rep_res = self.client.get("/api/v1/pharmacy/reports/")
        self.assertEqual(rep_res.status_code, 200)
        rep = rep_res.json()
        self.assertGreaterEqual(rep["low_stock_drugs_count"], 1)
        self.assertGreaterEqual(rep["expired_count"], 1)
        aml_pred = next(p for p in rep["predictions"] if p["drug_code"] == "DRG-AML-5")
        self.assertEqual(aml_pred["consumed_last_30_days"], 30)
        self.assertEqual(aml_pred["avg_daily_consumption"], 1.0)

    def test_stock_adjustment_requires_phc_admin_and_clinician_cannot_dispense(self):
        batch = InventoryBatch.objects.first()
        rx_item = PrescriptionItem.objects.first()

        # Clinician cannot dispense drugs (403)
        self._auth_as("doctor@demo.okenehealth.ng")
        self.assertEqual(
            self.client.post(
                "/api/v1/pharmacy/prescriptions/dispense/",
                {"prescription_item_id": str(rx_item.id), "quantity": 1},
                format="json",
            ).status_code,
            403,
        )

        # Pharmacist cannot unilaterally adjust stock without PHC Admin authorisation (403)
        self._auth_as("pharmacist@demo.okenehealth.ng")
        self.assertEqual(
            self.client.post(
                f"/api/v1/pharmacy/inventory/{batch.id}/adjust/",
                {"transaction_type": "adjustment", "quantity_delta": -5, "reason": "Damaged blister pack"},
                format="json",
            ).status_code,
            403,
        )

        # PHC Administrator authorises stock adjustment (200)
        self._auth_as("phcadmin@demo.okenehealth.ng")
        adj_res = self.client.post(
            f"/api/v1/pharmacy/inventory/{batch.id}/adjust/",
            {"transaction_type": "adjustment", "quantity_delta": -2, "reason": "Damaged blister pack verified"},
            format="json",
        )
        self.assertEqual(adj_res.status_code, 200)
        self.assertTrue(verify_audit_chain()["valid"])
