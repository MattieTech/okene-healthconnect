from datetime import timedelta
from django.core.management import call_command
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from audit.services import verify_audit_chain
from immunisation.models import ImmunisationRecord
from notifications.models import Notification
from patients.models import Patient
from recommendations.models import FollowUpTask, PreventiveAlert


class ModuleDChildHealthAndImmunisationTests(TestCase):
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

    def test_child_registration_npi_schedule_muac_and_defaulter_chw_loop(self):
        # 1. Nurse registers a 16-week-old infant -> early vaccines are already overdue!
        self._auth_as("nurse@demo.okenehealth.ng")
        dob = self.today - timedelta(weeks=16)
        reg_res = self.client.post(
            "/api/v1/immunisation/children/",
            {
                "first_name": "Sadiq",
                "last_name": "Ochu",
                "date_of_birth": dob.isoformat(),
                "sex": "male",
                "ward": "Okene Eba / Agassa",
                "caregiver_name": "Mariam Ochu",
                "caregiver_relationship": "Mother",
                "caregiver_phone": "0803 888 7766",
                "sms_consent": True,
            },
            format="json",
        )
        self.assertEqual(reg_res.status_code, 201)
        child_id = reg_res.json()["id"]
        self.assertEqual(reg_res.json()["vaccines_scheduled"], 10)
        child = Patient.objects.get(pk=child_id)

        # 2. Record Growth & MUAC < 11.5 cm -> Severe Acute Malnutrition classification
        gm_res = self.client.post(
            "/api/v1/immunisation/growth/",
            {
                "patient_id": child_id,
                "weight_kg": "4.60",
                "height_cm": "58.5",
                "muac_cm": "11.1",
                "feeding_practice": "mixed",
            },
            format="json",
        )
        self.assertEqual(gm_res.status_code, 201)
        self.assertEqual(gm_res.json()["nutrition_classification"], "severe_acute_malnutrition")

        # 3. Run Immunisation Defaulter Tracking sweep -> creates Alert, CHW FollowUpTask & SMS Notification
        sweep_res = self.client.post("/api/v1/immunisation/defaulters/")
        self.assertEqual(sweep_res.status_code, 200)
        self.assertGreaterEqual(sweep_res.json()["follow_up_tasks_created"], 1)
        self.assertTrue(
            PreventiveAlert.objects.filter(patient=child, rule_id="RULE_IMMUNISATION_DEFAULTER").exists()
        )
        self.assertTrue(
            Notification.objects.filter(patient=child, notification_type="IMMUNISATION_DEFAULTER_REMINDER").exists()
        )

        # 4. CHW views ward defaulter list & logs home visit outcome (but cannot administer vaccines 403)
        self._auth_as("chw@demo.okenehealth.ng")
        defaulter_list = self.client.get("/api/v1/immunisation/defaulters/")
        self.assertEqual(defaulter_list.status_code, 200)
        tasks = [t for t in defaulter_list.json()["follow_up_tasks"] if t["patient"] == child_id]
        self.assertGreaterEqual(len(tasks), 1)
        task_id = tasks[0]["id"]

        resolve_res = self.client.post(
            f"/api/v1/immunisation/defaulters/{task_id}/resolve/",
            {"status": "in_progress", "outcome_notes": "Visited household in Agassa; mother bringing child tomorrow."},
            format="json",
        )
        self.assertEqual(resolve_res.status_code, 200)

        overdue_rec = ImmunisationRecord.objects.filter(patient=child, status="overdue").first()
        chw_administer = self.client.post(
            f"/api/v1/immunisation/records/{overdue_rec.id}/administer/",
            {"batch_number_text": "PENTA-26-01"},
            format="json",
        )
        self.assertEqual(chw_administer.status_code, 403)

        # 5. Nurse administers the overdue vaccine -> record becomes administered & matching task auto-completes
        self._auth_as("nurse@demo.okenehealth.ng")
        admin_res = self.client.post(
            f"/api/v1/immunisation/records/{overdue_rec.id}/administer/",
            {"batch_number_text": "PENTA-26-01"},
            format="json",
        )
        self.assertEqual(admin_res.status_code, 200)
        self.assertEqual(admin_res.json()["status"], "administered")

        matching_task = FollowUpTask.objects.filter(
            patient=child,
            task_type="immunisation_defaulter",
            reason__icontains=overdue_rec.vaccine_schedule.vaccine_code,
        ).first()
        self.assertEqual(matching_task.status, "completed")
        self.assertTrue(verify_audit_chain()["valid"])

    def test_pharmacist_blocked_from_child_health_and_defaulters(self):
        self._auth_as("pharmacist@demo.okenehealth.ng")
        self.assertEqual(self.client.get("/api/v1/immunisation/children/").status_code, 403)
        self.assertEqual(self.client.get("/api/v1/immunisation/defaulters/").status_code, 403)
