from django.core.management import call_command
from django.test import TestCase
from rest_framework.test import APIClient

from audit.models import AuditLog, WorkflowTiming
from audit.services import verify_audit_chain
from authentication.models import User
from patients.models import MedicalHistory, Patient


class ModuleAPatientManagementAndEHRTests(TestCase):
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
        token = res.json()["tokens"]["access"]
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")

    def test_walkin_registration_duplicate_detection_and_human_override(self):
        self._auth_as("records@demo.okenehealth.ng")

        # 1. Attempt registering Amina Bello again -> must return 409 DUPLICATE_REVIEW_REQUIRED
        dup_payload = {
            "first_name": "Amina",
            "last_name": "Bello",
            "date_of_birth": "1997-05-14",
            "sex": "female",
            "phone": "0803 100 0010",
            "ward": "Okene Eba / Agassa",
        }
        dup_res = self.client.post("/api/v1/patients/", dup_payload, format="json")
        self.assertEqual(dup_res.status_code, 409)
        self.assertEqual(dup_res.json()["code"], "DUPLICATE_REVIEW_REQUIRED")
        self.assertGreaterEqual(len(dup_res.json()["duplicate_candidates"]), 1)

        # 2. Register genuinely new walk-in patient
        new_payload = {
            "first_name": "Usman",
            "last_name": "Adinoyi",
            "date_of_birth": "1985-11-20",
            "sex": "male",
            "phone": "0805 222 8899",
            "ward": "Okene Eba / Agassa",
            "community": "Agassa Hill",
            "address": "12 Hilltop Street, Agassa",
            "blood_group": "A+",
            "genotype": "AA",
            "preferred_language": "ebira",
            "next_of_kin_name": "Hauwa Adinoyi",
            "next_of_kin_relationship": "Spouse",
            "next_of_kin_phone": "0805 222 8800",
        }
        create_res = self.client.post("/api/v1/patients/", new_payload, format="json")
        self.assertEqual(create_res.status_code, 201)
        body = create_res.json()
        self.assertTrue(body["patient_number"].startswith("OKN-PHC-"))
        self.assertTrue(body["qr_svg_data_uri"].startswith("data:image/svg+xml;base64,"))
        self.assertEqual(len(body["contacts"]), 1)
        self.assertEqual(len(body["consents"]), 2)
        # Records Officer must NOT receive clinical_summary
        self.assertFalse(body["clinical_access_granted"])
        self.assertIsNone(body["clinical_summary"])

        # Workflow latency & audit trail verified
        self.assertTrue(WorkflowTiming.objects.filter(metric_name="patient_registration_ms").exists())
        self.assertTrue(verify_audit_chain()["valid"])

    def test_pharmacist_blocked_from_registration_and_records_officer_blocked_from_allergies(self):
        amina = Patient.objects.get(first_name="Amina", last_name="Bello")

        # Pharmacist cannot register walk-in patients
        self._auth_as("pharmacist@demo.okenehealth.ng")
        reg_denied = self.client.post(
            "/api/v1/patients/",
            {
                "first_name": "Test",
                "last_name": "Blocked",
                "date_of_birth": "1990-01-01",
                "sex": "male",
                "ward": "Bariki",
            },
            format="json",
        )
        self.assertEqual(reg_denied.status_code, 403)

        # Records officer cannot author clinical allergies
        self._auth_as("records@demo.okenehealth.ng")
        allergy_denied = self.client.post(
            f"/api/v1/patients/{amina.id}/allergies/",
            {"allergen": "Sulfa", "category": "drug", "severity": "severe", "reaction": "Rash"},
            format="json",
        )
        self.assertEqual(allergy_denied.status_code, 403)

    def test_clinician_qr_scan_clinical_ehr_and_sensitive_record_isolation(self):
        amina = Patient.objects.get(first_name="Amina", last_name="Bello")
        doctor = User.objects.get(email="doctor@demo.okenehealth.ng")

        # Add a restricted sensitive medical history record
        MedicalHistory.objects.create(
            patient=amina,
            condition_name="Confidential Reproductive Screening",
            category="communicable",
            sensitivity_level="restricted",
            recorded_by=doctor,
        )

        # Doctor (has can_access_sensitive_clinical=True) scans opaque QR token
        self._auth_as("doctor@demo.okenehealth.ng")
        qr_res = self.client.get(f"/api/v1/patients/by-qr/{amina.qr_token}/")
        self.assertEqual(qr_res.status_code, 200)
        ehr = qr_res.json()
        self.assertTrue(ehr["clinical_access_granted"])
        self.assertEqual(ehr["clinical_summary"]["allergies"][0]["allergen"], "Penicillin")
        cond_names = [h["condition_name"] for h in ehr["clinical_summary"]["medical_histories"]]
        self.assertIn("Confidential Reproductive Screening", cond_names)
        self.assertTrue(AuditLog.objects.filter(action="PATIENT_QR_CARD_SCANNED").exists())

        # Temporarily remove sensitive clearance from nurse -> restricted record must be hidden
        nurse = User.objects.get(email="nurse@demo.okenehealth.ng")
        nurse.can_access_sensitive_clinical = False
        nurse.save(update_fields=["can_access_sensitive_clinical"])

        self._auth_as("nurse@demo.okenehealth.ng")
        nurse_ehr = self.client.get(f"/api/v1/patients/{amina.id}/").json()
        nurse_conds = [h["condition_name"] for h in nurse_ehr["clinical_summary"]["medical_histories"]]
        self.assertNotIn("Confidential Reproductive Screening", nurse_conds)

    def test_patient_portal_own_and_dependent_access_and_cross_patient_block(self):
        self._auth_as("patient@demo.okenehealth.ng")
        my_res = self.client.get("/api/v1/patients/my-record/")
        self.assertEqual(my_res.status_code, 200)
        payload = my_res.json()
        self.assertEqual(payload["own_record"]["first_name"], "Amina")
        self.assertEqual(len(payload["dependents"]), 1)
        self.assertEqual(payload["dependents"][0]["first_name"], "Ohiani")

        # Attempting to view unrelated adult patient (Momohjimoh Ademu) must return 403
        other = Patient.objects.get(first_name="Momohjimoh", last_name="Ademu")
        forbidden_res = self.client.get(f"/api/v1/patients/{other.id}/")
        self.assertEqual(forbidden_res.status_code, 403)
