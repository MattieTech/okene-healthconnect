from django.core.exceptions import PermissionDenied
from django.core.management import call_command
from django.test import TestCase
from rest_framework.test import APIClient

from audit.models import AuditLog
from audit.services import verify_audit_chain
from authentication.models import User, UserRole
from facilities.models import Facility
from patients.models import Patient


class Stage4FoundationAndRBACTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_okene_demo")

    def setUp(self):
        self.client = APIClient()

    def test_argon2id_password_hashing_enforced(self):
        doctor = User.objects.get(email="doctor@demo.okenehealth.ng")
        self.assertTrue(
            doctor.password.startswith("argon2$"),
            f"Expected Argon2id password hash, got: {doctor.password[:20]}",
        )

    def test_okene_facilities_seeded_with_capabilities(self):
        res = self.client.get("/api/v1/facilities/")
        self.assertEqual(res.status_code, 200)
        names = {f["name"] for f in res.json()}
        self.assertIn("Agassa Primary Health Centre", names)
        self.assertIn("Idoma Maternal and Child Health Clinic", names)
        self.assertIn("Bariki Health Post / Centre", names)
        self.assertIn("Upogoro Primary Health Centre", names)
        self.assertIn("Reference Hospital, Okene", names)

    def test_patient_cannot_sign_into_staff_portal(self):
        res = self.client.post(
            "/api/v1/auth/staff/login/",
            {"identifier": "patient@demo.okenehealth.ng", "password": "OkeneHealth2026!"},
            format="json",
        )
        self.assertEqual(res.status_code, 403)
        self.assertTrue(AuditLog.objects.filter(action="AUTH_STAFF_PORTAL_DENIED").exists())

    def test_nigerian_local_phone_login_and_rbac_overview(self):
        # 08031000003 normalizes to +2348031000003 (Dr. Ibrahim Adavano, Clinician)
        res = self.client.post(
            "/api/v1/auth/staff/login/",
            {"identifier": "0803 100 0003", "password": "OkeneHealth2026!"},
            format="json",
        )
        self.assertEqual(res.status_code, 200)
        payload = res.json()
        self.assertEqual(payload["user"]["role"], UserRole.CLINICIAN)
        access = payload["tokens"]["access"]

        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")
        overview = self.client.get("/api/v1/analytics/workspace-overview/")
        self.assertEqual(overview.status_code, 200)
        self.assertEqual(overview.json()["role"], UserRole.CLINICIAN)
        self.assertTrue(len(overview.json()["metrics"]) >= 4)

        # Clinician must be denied access to admin audit logs (RBAC enforcement)
        denied_audit = self.client.get("/api/v1/audit/logs/")
        self.assertEqual(denied_audit.status_code, 403)

    def test_patient_self_registration_assigns_okn_phc_id_and_blocks_escalation(self):
        res = self.client.post(
            "/api/v1/auth/register/patient/",
            {
                "first_name": "Rahmat",
                "last_name": "Ohiare",
                "phone": "0806 555 1234",
                "email": "rahmat.ohiare@example.com",
                "date_of_birth": "2000-04-12",
                "gender": "female",
                "password": "SecurePassword2026",
                "consent": True,
                "role": "system_admin",  # Attempted escalation payload — must be ignored
            },
            format="json",
        )
        self.assertEqual(res.status_code, 201)
        user_data = res.json()["user"]
        self.assertEqual(user_data["role"], UserRole.PATIENT)
        self.assertTrue(user_data["patient_number"].startswith("OKN-PHC-"))
        patient = Patient.objects.get(patient_number=user_data["patient_number"])
        self.assertIsNotNone(patient.qr_token)
        self.assertNotIn("Rahmat", str(patient.qr_token))

    def test_tamper_evident_audit_hash_chain_and_immutability(self):
        integrity = verify_audit_chain()
        self.assertTrue(integrity["valid"])
        self.assertGreaterEqual(integrity["checked_records"], 1)

        first_log = AuditLog.objects.order_by("sequence_no").first()
        with self.assertRaises(PermissionDenied):
            first_log.action = "TAMPERED"
            first_log.save()
        with self.assertRaises(PermissionDenied):
            first_log.delete()
