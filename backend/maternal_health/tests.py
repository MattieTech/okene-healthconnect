from datetime import date, timedelta
from django.core.management import call_command
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from audit.services import verify_audit_chain
from authentication.models import User
from facilities.models import Facility
from maternal_health.models import ANCEpisode
from patients.models import Patient
from recommendations.models import PreventiveAlert


class ModuleCMaternalAndReproductiveHealthTests(TestCase):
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

    def test_anc_registration_naegele_edd_and_high_risk_monitoring_flags(self):
        agassa = Facility.objects.get(code="OKN-AGASSA-PHC")
        fatima = Patient.objects.create(
            primary_facility=agassa,
            first_name="Fatima",
            last_name="Sadiq",
            date_of_birth=date(1995, 3, 10),
            sex="female",
            ward="Okene Eba / Agassa",
        )
        ademu = Patient.objects.get(first_name="Momohjimoh", last_name="Ademu")

        self._auth_as("nurse@demo.okenehealth.ng")

        # Male patient must be rejected for ANC registration
        male_res = self.client.post(
            "/api/v1/maternal/episodes/",
            {"patient_id": str(ademu.id), "lmp_date": (timezone.localdate() - timedelta(weeks=12)).isoformat()},
            format="json",
        )
        self.assertEqual(male_res.status_code, 400)

        # Register Fatima with LMP 20 weeks ago -> Naegele EDD = LMP + 280 days
        lmp = timezone.localdate() - timedelta(weeks=20)
        ep_res = self.client.post(
            "/api/v1/maternal/episodes/",
            {
                "patient_id": str(fatima.id),
                "gravida": 3,
                "para": 2,
                "lmp_date": lmp.isoformat(),
                "previous_caesarean": False,
            },
            format="json",
        )
        self.assertEqual(ep_res.status_code, 201)
        ep = ep_res.json()
        self.assertEqual(ep["edd_date"], (lmp + timedelta(days=280)).isoformat())

        # Record ANC observation with elevated BP (152/98) & ++ proteinuria -> high-risk flag + PreventiveAlert
        visit_res = self.client.post(
            f"/api/v1/maternal/episodes/{ep['id']}/visits/",
            {
                "systolic_bp": 152,
                "diastolic_bp": 98,
                "weight_kg": "71.5",
                "fetal_heart_rate": 146,
                "urine_protein": "++",
                "haemoglobin_g_dl": "9.8",
                "iptp_sp_given": True,
            },
            format="json",
        )
        self.assertEqual(visit_res.status_code, 201)
        v_data = visit_res.json()
        self.assertTrue(v_data["requires_clinician_review"])
        self.assertGreaterEqual(len(v_data["risk_flags"]), 3)

        updated_ep = ANCEpisode.objects.get(pk=ep["id"])
        self.assertEqual(updated_ep.risk_level, "high")
        self.assertTrue(PreventiveAlert.objects.filter(patient=fatima, rule_id="RULE_ANC_ELEVATED_BP").exists())

    def test_delivery_capability_gate_and_postnatal_followup(self):
        bariki = Facility.objects.get(code="OKN-BARIKI-HP")  # has_delivery_services = False
        agassa = Facility.objects.get(code="OKN-AGASSA-PHC")  # has_delivery_services = True

        pat_bariki = Patient.objects.create(
            primary_facility=bariki,
            first_name="Khadija",
            last_name="Musa",
            date_of_birth=date(1998, 7, 1),
            sex="female",
            ward="Bariki",
        )
        ep_bariki = ANCEpisode.objects.create(
            patient=pat_bariki,
            facility=bariki,
            gravida=1,
            para=0,
            lmp_date=timezone.localdate() - timedelta(weeks=38),
            edd_date=timezone.localdate() + timedelta(weeks=2),
        )

        self._auth_as("nurse@demo.okenehealth.ng")
        # Delivery at Bariki Health Post (no delivery room) must be rejected 400
        bariki_del = self.client.post(
            f"/api/v1/maternal/episodes/{ep_bariki.id}/delivery/",
            {
                "delivery_date": timezone.localdate().isoformat(),
                "delivery_mode": "Spontaneous Vaginal Delivery",
                "delivery_outcome": "Live birth",
            },
            format="json",
        )
        self.assertEqual(bariki_del.status_code, 400)

        # Delivery at Agassa PHC (delivery-enabled) succeeds + Postnatal visit recorded
        amina_ep = ANCEpisode.objects.filter(facility=agassa, status="active").first()
        agassa_del = self.client.post(
            f"/api/v1/maternal/episodes/{amina_ep.id}/delivery/",
            {
                "delivery_date": timezone.localdate().isoformat(),
                "delivery_mode": "Spontaneous Vaginal Delivery",
                "delivery_outcome": "Healthy live female infant (3.2 kg)",
            },
            format="json",
        )
        self.assertEqual(agassa_del.status_code, 200)
        self.assertEqual(agassa_del.json()["status"], "delivered")

        pnc_res = self.client.post(
            "/api/v1/maternal/postnatal/",
            {
                "anc_episode_id": str(amina_ep.id),
                "mother_patient_id": str(amina_ep.patient_id),
                "visit_timing": "within_24h",
                "maternal_bp": "124/80",
                "breastfeeding_counselled": True,
                "newborn_weight_kg": "3.20",
            },
            format="json",
        )
        self.assertEqual(pnc_res.status_code, 201)

    def test_confidential_family_planning_rbac_and_clearance(self):
        amina = Patient.objects.get(first_name="Amina", last_name="Bello")

        # Pharmacist cannot access maternal/FP endpoints
        self._auth_as("pharmacist@demo.okenehealth.ng")
        self.assertEqual(self.client.get("/api/v1/maternal/family-planning/").status_code, 403)

        # Nurse WITH sensitive clearance can record confidential Family Planning
        self._auth_as("nurse@demo.okenehealth.ng")
        fp_ok = self.client.post(
            "/api/v1/maternal/family-planning/",
            {
                "patient_id": str(amina.id),
                "method_category": "implant",
                "acceptor_type": "new",
                "confidential_notes": "Counselling completed.",
            },
            format="json",
        )
        self.assertEqual(fp_ok.status_code, 201)

        # Revoke sensitive clearance -> nurse blocked 403 from confidential FP records
        nurse = User.objects.get(email="nurse@demo.okenehealth.ng")
        nurse.can_access_sensitive_clinical = False
        nurse.save(update_fields=["can_access_sensitive_clinical"])
        self._auth_as("nurse@demo.okenehealth.ng")
        self.assertEqual(self.client.get("/api/v1/maternal/family-planning/").status_code, 403)
        self.assertTrue(verify_audit_chain()["valid"])
