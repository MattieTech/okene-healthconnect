from datetime import date
from django.core.management import call_command
from django.test import TestCase
from rest_framework.test import APIClient

from audit.services import verify_audit_chain
from authentication.models import User, UserRole
from facilities.models import Facility
from notifications.models import Notification
from patients.models import Patient
from recommendations.models import FollowUpTask


class ModuleGLaboratoryTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_okene_demo")

    def setUp(self):
        self.client = APIClient()

    def _auth_as(self, email: str):
        res = self.client.post(
            "/api/v1/auth/login/",
            {"identifier": email, "password": "OkeneHealth2026!"},
            format="json",
        )
        self.assertEqual(res.status_code, 200)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {res.json()['tokens']['access']}")

    def test_lab_request_abnormal_result_alert_and_external_lab_capability_gate(self):
        ademu = Patient.objects.get(first_name="Momohjimoh", last_name="Ademu")

        # 1. At Agassa PHC (has_laboratory=True), Clinician requests CBC -> status = 'requested'
        self._auth_as("doctor@demo.okenehealth.ng")
        req_res = self.client.post(
            "/api/v1/laboratory/requests/",
            {
                "patient_id": str(ademu.id),
                "test_code": "LAB-HB",
                "test_name": "Haemoglobin / Packed Cell Volume",
                "priority": "urgent",
            },
            format="json",
        )
        self.assertEqual(req_res.status_code, 201)
        req_id = req_res.json()["id"]
        self.assertEqual(req_res.json()["status"], "requested")

        # 2. Lab personnel updates status & records abnormal result -> clinician notified + FollowUpTask created
        self._auth_as("lab@demo.okenehealth.ng")
        st_res = self.client.post(
            f"/api/v1/laboratory/requests/{req_id}/status/",
            {"status": "sample_collected"},
            format="json",
        )
        self.assertEqual(st_res.status_code, 200)

        res_rec = self.client.post(
            f"/api/v1/laboratory/requests/{req_id}/result/",
            {
                "result_value": "6.5",
                "unit": "g/dL",
                "reference_range": "12.0–16.0 g/dL",
                "is_abnormal": True,
                "interpretation_notes": "Marked anaemia — urgent clinician review.",
            },
            format="json",
        )
        self.assertEqual(res_rec.status_code, 201)
        self.assertEqual(res_rec.json()["status"], "completed")
        self.assertTrue(Notification.objects.filter(patient=ademu, notification_type="LAB_RESULT_AVAILABLE").exists())
        self.assertTrue(FollowUpTask.objects.filter(patient=ademu, task_type="abnormal_lab_followup").exists())

        # 3. At Bariki Health Post (has_laboratory=False), clinician order automatically routes to External Lab
        bariki = Facility.objects.get(code="OKN-BARIKI-HP")
        bariki_doc = User.objects.create_user(
            email="barikidoc@demo.okenehealth.ng",
            password="OkeneHealth2026!",
            first_name="Musa",
            last_name="Bello",
            role=UserRole.CLINICIAN,
            facility=bariki,
        )
        bariki_pat = Patient.objects.create(
            primary_facility=bariki,
            first_name="Sule",
            last_name="Dan",
            date_of_birth=date(1992, 1, 1),
            sex="male",
            ward="Bariki",
        )
        self._auth_as(bariki_doc.email)
        ext_res = self.client.post(
            "/api/v1/laboratory/requests/",
            {
                "patient_id": str(bariki_pat.id),
                "test_code": "LAB-LFT",
                "test_name": "Liver Function Panel",
            },
            format="json",
        )
        self.assertEqual(ext_res.status_code, 201)
        self.assertEqual(ext_res.json()["status"], "referred_external")
        self.assertIn("Reference Hospital", ext_res.json()["external_lab_facility"])
        self.assertTrue(verify_audit_chain()["valid"])
