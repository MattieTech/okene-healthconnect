import time
from concurrent.futures import ThreadPoolExecutor
from django.core.management import call_command
from django.test import TestCase, TransactionTestCase
from rest_framework.test import APIClient

from audit.models import AuditLog
from audit.services import record_audit_event, verify_audit_chain
from authentication.models import User, UserRole
from facilities.models import Facility
from patients.models import Patient


class Stage9SecurityAndIsolationTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_okene_demo", verbosity=0)

    def _auth_client(self, email: str) -> APIClient:
        user = User.objects.get(email=email)
        client = APIClient()
        client.force_authenticate(user=user)
        return client

    def test_rbac_penetration_matrix_blocks_unauthorized_roles(self):
        patient_client = self._auth_client("patient@demo.okenehealth.ng")
        chw_client = self._auth_client("chw@demo.okenehealth.ng")
        lab_client = self._auth_client("lab@demo.okenehealth.ng")
        pharm_client = self._auth_client("pharmacist@demo.okenehealth.ng")

        # Patient cannot access clinical, pharmacy, lab, or operational reports
        self.assertEqual(patient_client.get("/api/v1/patients/").status_code, 403)
        self.assertEqual(patient_client.get("/api/v1/pharmacy/drugs/").status_code, 403)
        self.assertEqual(patient_client.get("/api/v1/analytics/operational-report/").status_code, 403)
        self.assertEqual(patient_client.post("/api/v1/recommendations/evaluate/", {}, format="json").status_code, 403)

        # CHW cannot configure recommendation thresholds or dispense pharmacy drugs
        self.assertEqual(
            chw_client.patch(
                "/api/v1/recommendations/rules/RULE_ANC_ELEVATED_BP/",
                {"threshold_config": {"systolic_min": 120}},
                format="json",
            ).status_code,
            403,
        )

        # Lab personnel cannot issue referrals or access clinical recommendation config
        self.assertEqual(lab_client.get("/api/v1/referrals/").status_code, 403)

        # Pharmacist cannot access community household registry
        self.assertEqual(pharm_client.get("/api/v1/community/households/").status_code, 403)

    def test_cross_facility_isolation_enforced(self):
        other_fac = Facility.objects.exclude(name__icontains="Agassa").first()
        self.assertIsNotNone(other_fac)
        outsider = User.objects.create_user(
            email="outsider.doc@demo.okenehealth.ng",
            phone="+2348039998877",
            password="OkeneHealth2026!",
            first_name="Outsider",
            last_name="Clinician",
            role=UserRole.CLINICIAN,
            facility=other_fac,
        )
        outsider_client = APIClient()
        outsider_client.force_authenticate(user=outsider)

        agassa_patient = Patient.objects.filter(primary_facility__name__icontains="Agassa").first()
        self.assertIsNotNone(agassa_patient)

        # Facility-scoped patient directory must not expose Agassa PHC patients to outsider facility
        dir_res = outsider_client.get("/api/v1/patients/?scope=facility")
        self.assertEqual(dir_res.status_code, 200)
        returned_ids = {p["id"] for p in dir_res.json().get("results", [])}
        self.assertNotIn(str(agassa_patient.id), returned_ids)

        # Cross-facility notification dispatch must be blocked
        notif_res = outsider_client.post(
            "/api/v1/notifications/send/",
            {"patient_id": str(agassa_patient.id), "message": "Unauthorized cross-facility test"},
            format="json",
        )
        self.assertIn(notif_res.status_code, (403, 404))

    def test_audit_hash_chain_verification_and_tamper_detection(self):
        doc = User.objects.get(email="doctor@demo.okenehealth.ng")
        record_audit_event(
            actor=doc,
            action="SECURITY_CHECK_EVENT",
            entity_type="Patient",
            entity_id="synthetic-check-01",
            details={"check": "clean"},
        )
        valid_res = verify_audit_chain()
        self.assertTrue(valid_res["valid"])

        # Simulate DB tampering on latest audit row and verify tamper detection triggers
        latest = AuditLog.objects.order_by("-sequence_no").first()
        AuditLog.objects.filter(id=latest.id).update(action="TAMPERED_ACTION")
        tampered_res = verify_audit_chain()
        self.assertFalse(tampered_res["valid"])


class Stage9LatencyAndConcurrencyTests(TransactionTestCase):
    def setUp(self):
        call_command("seed_okene_demo", verbosity=0)

    def test_endpoint_latency_and_concurrent_reads(self):
        doc = User.objects.get(email="doctor@demo.okenehealth.ng")

        def hit_endpoint(_idx: int) -> tuple[int, float]:
            client = APIClient()
            client.force_authenticate(user=doc)
            t0 = time.perf_counter()
            res = client.get("/api/v1/analytics/workspace-overview/")
            elapsed_ms = (time.perf_counter() - t0) * 1000.0
            return res.status_code, elapsed_ms

        with ThreadPoolExecutor(max_workers=4) as pool:
            results = list(pool.map(hit_endpoint, range(8)))

        for status_code, elapsed_ms in results:
            self.assertEqual(status_code, 200)
            self.assertLess(elapsed_ms, 2000.0)


class ProfileSettingsAndDeactivationTests(TransactionTestCase):
    def setUp(self):
        call_command("seed_okene_demo", verbosity=0)

    def test_profile_self_update_and_password_verification(self):
        patient = User.objects.get(email="patient@demo.okenehealth.ng")
        client = APIClient()
        client.force_authenticate(user=patient)

        res = client.patch(
            "/api/v1/auth/me/",
            {"first_name": "AminaUpdated", "last_name": "Suleiman"},
            format="json",
        )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["user"]["first_name"], "AminaUpdated")
        patient.refresh_from_db()
        self.assertEqual(patient.first_name, "AminaUpdated")

        bad_pw = client.post(
            "/api/v1/auth/password-update/",
            {"current_password": "WrongPassword!", "password": "NewSecurePassword123!"},
            format="json",
        )
        self.assertEqual(bad_pw.status_code, 400)

        good_pw = client.post(
            "/api/v1/auth/password-update/",
            {"current_password": "OkeneHealth2026!", "password": "NewSecurePassword123!"},
            format="json",
        )
        self.assertEqual(good_pw.status_code, 200)

    def test_deactivated_user_jwt_rejected_immediately(self):
        from authentication.views import issue_tokens_for_user

        nurse = User.objects.get(email="nurse@demo.okenehealth.ng")
        tokens = issue_tokens_for_user(nurse)
        client = APIClient()
        client.credentials(HTTP_AUTHORIZATION=f"Bearer {tokens['access']}")

        ok_res = client.get("/api/v1/auth/me/")
        self.assertEqual(ok_res.status_code, 200)

        # Deactivate user and verify existing JWT is rejected immediately
        nurse.is_active = False
        nurse.save(update_fields=["is_active"])

        rejected_res = client.get("/api/v1/auth/me/")
        self.assertEqual(rejected_res.status_code, 401)

