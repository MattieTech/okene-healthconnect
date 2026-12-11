from datetime import timedelta
from django.core.management import call_command
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from appointments.models import Appointment
from audit.services import verify_audit_chain
from authentication.models import User
from facilities.models import Facility, ServiceCatalogue
from patients.models import Patient
from pharmacy.models import Drug, Prescription
from recommendations.models import FollowUpTask, PreventiveAlert


class ModuleEConsultationAndDiseaseManagementTests(TestCase):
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

    def test_nurse_vitals_abnormal_flagging_and_chronic_htn_alert(self):
        ademu = Patient.objects.get(first_name="Momohjimoh", last_name="Ademu")
        self._auth_as("nurse@demo.okenehealth.ng")

        res = self.client.post(
            "/api/v1/consultations/vitals/",
            {
                "patient_id": str(ademu.id),
                "systolic_bp": 164,
                "diastolic_bp": 98,
                "temperature_c": "37.1",
                "pulse_bpm": 88,
                "weight_kg": "77.2",
                "height_cm": "171.0",
            },
            format="json",
        )
        self.assertEqual(res.status_code, 201)
        data = res.json()
        self.assertTrue(data["is_abnormal"])
        self.assertTrue(any("Elevated BP" in f for f in data["abnormal_flags"]))
        self.assertTrue(
            PreventiveAlert.objects.filter(patient=ademu, rule_id="RULE_CHRONIC_HTN_UNCONTROLLED").exists()
        )
        self.assertTrue(FollowUpTask.objects.filter(patient=ademu, task_type="chronic_disease_review").exists())

        # Nurse cannot author outpatient diagnoses/consultations (Clinician-only)
        consult_denied = self.client.post(
            "/api/v1/consultations/visits/",
            {
                "patient_id": str(ademu.id),
                "chief_complaint": "Attempted diagnosis by nurse",
            },
            format="json",
        )
        self.assertEqual(consult_denied.status_code, 403)

    def test_non_clinical_roles_blocked_from_consultations_and_disease_register(self):
        ademu = Patient.objects.get(first_name="Momohjimoh", last_name="Ademu")
        for email in ("pharmacist@demo.okenehealth.ng", "records@demo.okenehealth.ng", "chw@demo.okenehealth.ng"):
            self._auth_as(email)
            self.assertEqual(self.client.get("/api/v1/consultations/visits/").status_code, 403)
            self.assertEqual(self.client.get("/api/v1/consultations/disease-register/").status_code, 403)
            self.assertEqual(
                self.client.post(
                    "/api/v1/consultations/vitals/",
                    {"patient_id": str(ademu.id), "temperature_c": "36.8"},
                    format="json",
                ).status_code,
                403,
            )

    def test_clinician_consultation_diagnosis_prescription_and_chronic_trends(self):
        ademu = Patient.objects.get(first_name="Momohjimoh", last_name="Ademu")
        agassa = Facility.objects.get(code="OKN-AGASSA-PHC")
        ncd_srv = ServiceCatalogue.objects.get(code="SRV-NCD")
        al_drug = Drug.objects.get(code="DRG-AL-20120")

        apt = Appointment.objects.create(
            patient=ademu,
            facility=agassa,
            service=ncd_srv,
            scheduled_date=timezone.localdate(),
            status="checked_in",
            checked_in_at=timezone.now() - timedelta(minutes=15),
        )

        self._auth_as("doctor@demo.okenehealth.ng")
        res = self.client.post(
            "/api/v1/consultations/visits/",
            {
                "patient_id": str(ademu.id),
                "appointment_id": str(apt.id),
                "visit_type": "chronic_review",
                "chief_complaint": "Follow-up BP check, fever, and generalised body aches",
                "clinical_assessment": "Uncomplicated Malaria alongside known Hypertension",
                "treatment_plan": "ACT 3-day course; reinforce daily antihypertensive adherence",
                "follow_up_date": (timezone.localdate() + timedelta(days=14)).isoformat(),
                "vitals": {
                    "systolic_bp": 146,
                    "diastolic_bp": 92,
                    "temperature_c": "38.5",
                    "blood_glucose_mmol": "8.2",
                    "glucose_context": "fasting",
                    "weight_kg": "76.8",
                    "height_cm": "171.0",
                },
                "diagnoses": [
                    {
                        "disease_category": "malaria",
                        "icd_code": "B54",
                        "title": "Uncomplicated Plasmodium falciparum malaria",
                        "certainty": "confirmed",
                    },
                    {
                        "disease_category": "diabetes",
                        "icd_code": "E11",
                        "title": "Type 2 Diabetes Mellitus (screening)",
                        "is_chronic_enrolled": True,
                        "medication_adherence": "good",
                    },
                ],
                "prescription_items": [
                    {
                        "drug_id": str(al_drug.id),
                        "dosage_instruction": "4 tablets twice daily",
                        "frequency": "BD",
                        "duration_days": 3,
                        "quantity_prescribed": 24,
                    }
                ],
            },
            format="json",
        )
        self.assertEqual(res.status_code, 201)
        visit_json = res.json()
        self.assertTrue(visit_json["visit_number"].startswith("VST-OKN-"))
        self.assertEqual(len(visit_json["diagnoses"]), 2)
        self.assertEqual(len(visit_json["prescriptions"][0]["items"]), 1)

        # Linked appointment transitioned to completed and prescription queued for pharmacy
        apt.refresh_from_db()
        self.assertEqual(apt.status, "completed")
        self.assertTrue(Prescription.objects.filter(visit_id=visit_json["id"], status="pending").exists())
        # Diabetes alert triggered from elevated fasting glucose (8.2 >= 7.0)
        self.assertTrue(
            PreventiveAlert.objects.filter(patient=ademu, rule_id="RULE_CHRONIC_DM_UNCONTROLLED").exists()
        )

        # Chronic monitoring endpoint returns BP, glucose & weight time-series
        mon_res = self.client.get(f"/api/v1/consultations/chronic-monitoring/{ademu.id}/")
        self.assertEqual(mon_res.status_code, 200)
        mon = mon_res.json()
        self.assertGreaterEqual(len(mon["bp_series"]), 2)
        self.assertGreaterEqual(len(mon["glucose_series"]), 1)
        self.assertIsNotNone(mon["weight_series"][-1]["bmi"])

    def test_sensitive_hiv_record_requires_clearance_and_lga_supervisor_is_deidentified(self):
        ademu = Patient.objects.get(first_name="Momohjimoh", last_name="Ademu")
        doctor = User.objects.get(email="doctor@demo.okenehealth.ng")

        # Doctor with clearance logs an HIV-related confidential visit
        self._auth_as("doctor@demo.okenehealth.ng")
        hiv_res = self.client.post(
            "/api/v1/consultations/visits/",
            {
                "patient_id": str(ademu.id),
                "visit_type": "outpatient",
                "chief_complaint": "Confidential antiretroviral follow-up",
                "diagnoses": [
                    {
                        "disease_category": "hiv_related",
                        "icd_code": "B24",
                        "title": "HIV care & ART adherence support",
                        "medication_adherence": "good",
                    }
                ],
            },
            format="json",
        )
        self.assertEqual(hiv_res.status_code, 201)
        self.assertEqual(hiv_res.json()["sensitivity_level"], "restricted")

        # Revoke sensitive clearance from nurse -> HIV register must hide the restricted entry
        nurse = User.objects.get(email="nurse@demo.okenehealth.ng")
        nurse.can_access_sensitive_clinical = False
        nurse.save(update_fields=["can_access_sensitive_clinical"])

        self._auth_as("nurse@demo.okenehealth.ng")
        reg_nurse = self.client.get("/api/v1/consultations/disease-register/?category=hiv_related")
        self.assertEqual(reg_nurse.status_code, 200)
        self.assertEqual(reg_nurse.json()["total_cases"], 0)

        # LGA supervisor gets de-identified disease surveillance counts only
        self._auth_as("supervisor@demo.okenehealth.ng")
        reg_sup = self.client.get("/api/v1/consultations/disease-register/")
        self.assertEqual(reg_sup.status_code, 200)
        self.assertTrue(reg_sup.json()["deidentified_mode"])
        self.assertEqual(reg_sup.json()["results"], [])
        self.assertTrue(verify_audit_chain()["valid"])
