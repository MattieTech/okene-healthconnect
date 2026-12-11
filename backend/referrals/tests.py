from django.core.management import call_command
from django.test import TestCase
from rest_framework.test import APIClient

from audit.services import verify_audit_chain
from facilities.models import Facility
from patients.models import Patient
from recommendations.models import FollowUpTask


class ModuleHElectronicReferralTests(TestCase):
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

    def test_electronic_referral_counter_referral_and_did_not_attend_followup(self):
        amina = Patient.objects.get(first_name="Amina", last_name="Bello")
        ref_hosp = Facility.objects.get(code="OKN-REF-HOSP")

        # Pharmacist cannot issue referrals (403)
        self._auth_as("pharmacist@demo.okenehealth.ng")
        self.assertEqual(
            self.client.post(
                "/api/v1/referrals/",
                {
                    "patient_id": str(amina.id),
                    "destination_facility_id": str(ref_hosp.id),
                    "reason_for_referral": "Test",
                    "provisional_diagnosis": "Test",
                    "clinical_summary": "Test summary",
                },
                format="json",
            ).status_code,
            403,
        )

        # Clinician issues urgent referral to Reference Hospital, Okene
        self._auth_as("doctor@demo.okenehealth.ng")
        ref_res = self.client.post(
            "/api/v1/referrals/",
            {
                "patient_id": str(amina.id),
                "destination_facility_id": str(ref_hosp.id),
                "urgency": "urgent",
                "reason_for_referral": "Obstetric review for elevated BP (146/94) with proteinuria",
                "provisional_diagnosis": "Gestational Hypertension / Pre-Eclampsia Rule-Out",
                "clinical_summary": "26w gestation, BP 146/94, +1 proteinuria at Agassa PHC.",
                "pre_referral_treatment": "Oral Methyldopa 250mg stat",
            },
            format="json",
        )
        self.assertEqual(ref_res.status_code, 201)
        ref_id = ref_res.json()["id"]
        self.assertTrue(ref_res.json()["referral_number"].startswith("REF-OKN-"))

        # Mark did_not_attend -> creates referral_tracking FollowUpTask
        dna_res = self.client.post(
            f"/api/v1/referrals/{ref_id}/status/",
            {"status": "did_not_attend"},
            format="json",
        )
        self.assertEqual(dna_res.status_code, 200)
        self.assertTrue(FollowUpTask.objects.filter(patient=amina, task_type="referral_tracking").exists())

        # Patient later attends & Counter-Referral feedback closes the loop -> status = 'completed'
        cr_res = self.client.post(
            f"/api/v1/referrals/{ref_id}/counter-referral/",
            {
                "receiving_clinician_name": "Dr. Musa (Obs & Gyn, Reference Hospital Okene)",
                "final_diagnosis": "Mild Gestational Hypertension",
                "treatment_provided": "Stabilised on Methyldopa 250mg TDS; urinalysis clear on repeat.",
                "phc_follow_up_plan": "Weekly BP monitoring at Agassa PHC; return if BP >= 150/100.",
            },
            format="json",
        )
        self.assertEqual(cr_res.status_code, 201)
        self.assertEqual(cr_res.json()["status"], "completed")
        self.assertEqual(cr_res.json()["counter_referral"]["final_diagnosis"], "Mild Gestational Hypertension")
        self.assertTrue(verify_audit_chain()["valid"])
