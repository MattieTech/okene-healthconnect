from datetime import timedelta

from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from django.test import TestCase
from django.utils import timezone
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
        patient_user = User.objects.get(email="patient@demo.okenehealth.ng")
        doc_user = User.objects.get(email="doctor@demo.okenehealth.ng")
        patient = self._auth_client("patient@demo.okenehealth.ng")
        doc = self._auth_client("doctor@demo.okenehealth.ng")

        # Presence: mark doctor online and patient offline 10 mins ago
        User.objects.filter(pk=doc_user.pk).update(last_active_at=timezone.now())
        User.objects.filter(pk=patient_user.pk).update(last_active_at=timezone.now() - timedelta(minutes=10))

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
        self.assertTrue(start.json()["peer_presence"]["is_online"])
        self.assertEqual(start.json()["peer_presence"]["status_text"], "Online")

        # Idempotent message send with client_message_id
        reply = doc.post(
            f"/api/v1/consultations/telehealth/{visit_id}/messages/",
            {
                "message_text": "Check your hydration and rest; please visit PHC tomorrow for BP check.",
                "mode": "text",
                "client_message_id": "msg-dedup-001",
            },
            format="json",
        )
        self.assertEqual(reply.status_code, 201)
        self.assertEqual(reply.json()["sender_id"], str(doc_user.id))

        dup = doc.post(
            f"/api/v1/consultations/telehealth/{visit_id}/messages/",
            {
                "message_text": "Check your hydration and rest; please visit PHC tomorrow for BP check.",
                "mode": "text",
                "client_message_id": "msg-dedup-001",
            },
            format="json",
        )
        self.assertEqual(dup.status_code, 200)
        self.assertEqual(dup.json()["id"], reply.json()["id"])

        # Patient fetches thread -> marks doctor's message as read & delivered
        thread = patient.get(f"/api/v1/consultations/telehealth/{visit_id}/messages/")
        self.assertEqual(thread.status_code, 200)
        msgs = thread.json()["messages"]
        self.assertEqual(len(msgs), 2)
        self.assertEqual(msgs[0]["sender_id"], str(patient_user.id))
        self.assertEqual(msgs[1]["sender_id"], str(doc_user.id))
        self.assertIsNotNone(msgs[1]["read_at"])

    def test_attachments_voice_note_and_access_control(self):
        patient = self._auth_client("patient@demo.okenehealth.ng")
        doc = self._auth_client("doctor@demo.okenehealth.ng")
        other = self._auth_client("pharmacist@demo.okenehealth.ng")

        start = patient.post(
            "/api/v1/consultations/telehealth/",
            {"chief_complaint": "Lab result review"},
            format="json",
        )
        visit_id = start.json()["id"]

        # Reject unsafe executable upload
        bad_file = SimpleUploadedFile("virus.exe", b"MZ...", content_type="application/octet-stream")
        bad_res = patient.post(
            f"/api/v1/consultations/telehealth/{visit_id}/messages/",
            {"attachment": bad_file, "mode": "attachment"},
            format="multipart",
        )
        self.assertEqual(bad_res.status_code, 400)

        # Accept valid PDF lab report
        pdf_file = SimpleUploadedFile("lab-report.pdf", b"%PDF-1.4\n1 0 obj\n", content_type="application/pdf")
        ok_res = patient.post(
            f"/api/v1/consultations/telehealth/{visit_id}/messages/",
            {"attachment": pdf_file, "mode": "attachment", "message_text": "My lab slip"},
            format="multipart",
        )
        self.assertEqual(ok_res.status_code, 201)
        msg_id = ok_res.json()["id"]
        self.assertIn(f"/attachments/{msg_id}/", ok_res.json()["attachment_url"])

        # Authorized clinician can download, unauthorized pharmacist gets 403
        dl_doc = doc.get(f"/api/v1/consultations/telehealth/{visit_id}/attachments/{msg_id}/")
        self.assertEqual(dl_doc.status_code, 200)
        dl_other = other.get(f"/api/v1/consultations/telehealth/{visit_id}/attachments/{msg_id}/")
        self.assertEqual(dl_other.status_code, 403)

    def test_webrtc_call_signaling_lifecycle(self):
        patient = self._auth_client("patient@demo.okenehealth.ng")
        doc = self._auth_client("doctor@demo.okenehealth.ng")

        start = patient.post(
            "/api/v1/consultations/telehealth/",
            {"chief_complaint": "Follow-up call"},
            format="json",
        )
        visit_id = start.json()["id"]

        call_res = doc.post(
            f"/api/v1/consultations/telehealth/{visit_id}/calls/",
            {"call_type": "video", "offer_sdp": "v=0\no=- 123 2 IN IP4 127.0.0.1\n"},
            format="json",
        )
        self.assertEqual(call_res.status_code, 201)
        call_id = call_res.json()["id"]
        self.assertEqual(call_res.json()["status"], "ringing")

        ans = patient.post(
            f"/api/v1/consultations/telehealth/{visit_id}/calls/{call_id}/signal/",
            {"action": "answer", "answer_sdp": "v=0\no=- 456 2 IN IP4 127.0.0.1\n"},
            format="json",
        )
        self.assertEqual(ans.status_code, 200)
        self.assertEqual(ans.json()["status"], "active")

        end = doc.post(
            f"/api/v1/consultations/telehealth/{visit_id}/calls/{call_id}/signal/",
            {"action": "end"},
            format="json",
        )
        self.assertEqual(end.status_code, 200)
        self.assertEqual(end.json()["status"], "ended")

    def test_password_recovery_by_nigerian_phone(self):
        anon = APIClient()
        res = anon.post(
            "/api/v1/auth/password-recovery/",
            {"identifier": "0803 100 0010"},
            format="json",
        )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["status"], "dispatched")
