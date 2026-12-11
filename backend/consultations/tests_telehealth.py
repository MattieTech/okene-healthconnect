from django.core.management import call_command
from django.test import TestCase
from rest_framework.test import APIClient

from authentication.models import User


class TelehealthConsultationTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_okene_demo", verbosity=0)

    def _auth_client(self, email: str) -> APIClient:
        user = User.objects.get(email=email)
        client = APIClient()
        client.force_authenticate(user=user)
        return client

    def test_patient_and_clinician_telehealth_session_and_messaging(self):
        patient = self._auth_client("patient@demo.okenehealth.ng")
        doc = self._auth_client("doctor@demo.okenehealth.ng")

        start = patient.post(
            "/api/v1/consultations/telehealth/",
            {
                "chief_complaint": "Mild headache and dizziness since morning",
                "initial_message": "Good afternoon Doctor, I cannot travel to Agassa PHC today.",
                "mode": "text",
            },
            format="json",
        )
        self.assertEqual(start.status_code, 201)
        visit_id = start.json()["id"]

        reply = doc.post(
            f"/api/v1/consultations/telehealth/{visit_id}/messages/",
            {
                "message_text": "Check your hydration and rest; please visit PHC tomorrow for BP check.",
                "mode": "text",
                "mark_completed": True,
            },
            format="json",
        )
        self.assertEqual(reply.status_code, 201)

        thread = patient.get(f"/api/v1/consultations/telehealth/{visit_id}/messages/")
        self.assertEqual(thread.status_code, 200)
        self.assertEqual(len(thread.json()["messages"]), 2)
