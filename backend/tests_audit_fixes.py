import os
from unittest.mock import patch

from django.core.management import call_command
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from authentication.models import User
from facilities.models import Facility
from notifications.models import Notification
from patients.models import Patient
from referrals.models import Referral


class AuditFixesIntegrationTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_okene_demo", verbosity=0)

    def _client(self, email: str) -> APIClient:
        user = User.objects.get(email=email)
        client = APIClient()
        client.force_authenticate(user=user)
        return client

    def test_unconfigured_sms_and_email_do_not_claim_delivered(self):
        chw = self._client("chw@demo.okenehealth.ng")
        patient = Patient.objects.exclude(phone="").first()
        with patch.dict(os.environ, {"SMS_PROVIDER": ""}):
            res = chw.post(
                "/api/v1/notifications/send/",
                {
                    "patient_id": str(patient.id),
                    "channel": "sms",
                    "language": "en",
                    "notification_type": "reminder",
                    "message": "Test reminder",
                },
                format="json",
            )
        self.assertEqual(res.status_code, 201)
        self.assertEqual(res.json()["delivery_status"], "not_configured")
        self.assertEqual(res.json()["provider"], "unconfigured")

    def test_notification_preferences_mark_all_read_and_retry(self):
        patient_user = User.objects.get(email="patient@demo.okenehealth.ng")
        client = self._client("patient@demo.okenehealth.ng")

        pref_res = client.patch(
            "/api/v1/notifications/preferences/",
            {"sms_enabled": False, "preferred_language": "ebira"},
            format="json",
        )
        self.assertEqual(pref_res.status_code, 200)
        self.assertFalse(pref_res.json()["sms_enabled"])
        self.assertEqual(pref_res.json()["preferred_language"], "ebira")

        notif = Notification.objects.create(
            recipient_user=patient_user,
            channel="sms",
            notification_type="test",
            subject="Test",
            message="Retry me",
            delivery_status="failed",
        )
        with patch.dict(os.environ, {"SMS_PROVIDER": ""}):
            retry_res = client.post(f"/api/v1/notifications/inbox/{notif.id}/retry/")
        self.assertEqual(retry_res.status_code, 200)
        self.assertEqual(retry_res.json()["retry_count"], 1)
        self.assertEqual(retry_res.json()["delivery_status"], "not_configured")

        mark_res = client.post("/api/v1/notifications/inbox/mark-all-read/")
        self.assertEqual(mark_res.status_code, 200)
        self.assertGreaterEqual(mark_res.json()["marked_read"], 1)

    def test_telehealth_incoming_call_busy_check_and_message_notification(self):
        doc_client = self._client("doctor@demo.okenehealth.ng")
        pat_client = self._client("patient@demo.okenehealth.ng")
        patient = Patient.objects.get(portal_user__email="patient@demo.okenehealth.ng")

        sess_res = doc_client.post(
            "/api/v1/consultations/telehealth/",
            {"patient_id": str(patient.id), "chief_complaint": "BP follow-up"},
            format="json",
        )
        self.assertEqual(sess_res.status_code, 201)
        visit_id = sess_res.json()["id"]

        # Sending a message creates an in-app notification for the patient
        msg_res = doc_client.post(
            f"/api/v1/consultations/telehealth/{visit_id}/messages/",
            {"message_text": "Hello, please check your blood pressure.", "mode": "text"},
            format="json",
        )
        self.assertEqual(msg_res.status_code, 201)
        self.assertTrue(
            Notification.objects.filter(
                recipient_user=patient.portal_user,
                notification_type="new_message",
                action_url=f"/telehealth?session={visit_id}",
            ).exists()
        )

        # Doctor initiates a video call
        call_res = doc_client.post(
            f"/api/v1/consultations/telehealth/{visit_id}/calls/",
            {"call_type": "video", "offer_sdp": '{"type":"offer","sdp":"dummy"}'},
            format="json",
        )
        self.assertEqual(call_res.status_code, 201)
        call_id = call_res.json()["id"]

        # Patient sees the incoming call globally
        inc_res = pat_client.get("/api/v1/consultations/telehealth/incoming-calls/")
        self.assertEqual(inc_res.status_code, 200)
        self.assertEqual(len(inc_res.json()["results"]), 1)
        self.assertEqual(inc_res.json()["results"][0]["id"], call_id)

        # Caller cancels the call
        cancel_res = doc_client.post(
            f"/api/v1/consultations/telehealth/{visit_id}/calls/{call_id}/signal/",
            {"action": "cancel"},
            format="json",
        )
        self.assertEqual(cancel_res.status_code, 200)
        self.assertEqual(cancel_res.json()["status"], "missed")

    def test_referral_accept_reject_and_followup_crud(self):
        doc_client = self._client("doctor@demo.okenehealth.ng")
        patient = Patient.objects.exclude(phone="").first()
        dest = Facility.objects.filter(is_active=True).exclude(id=patient.primary_facility_id).first()

        ref_res = doc_client.post(
            "/api/v1/referrals/",
            {
                "patient_id": str(patient.id),
                "destination_facility_id": str(dest.id),
                "urgency": "urgent",
                "reason_for_referral": "Specialist cardiac review",
                "provisional_diagnosis": "Severe hypertension",
                "clinical_summary": "BP 180/110 mmHg on review",
            },
            format="json",
        )
        self.assertEqual(ref_res.status_code, 201)
        ref_id = ref_res.json()["id"]

        # Reject without reason fails
        bad_rej = doc_client.post(
            f"/api/v1/referrals/{ref_id}/status/",
            {"status": "rejected"},
            format="json",
        )
        self.assertEqual(bad_rej.status_code, 400)

        # Accept succeeds
        acc_res = doc_client.post(
            f"/api/v1/referrals/{ref_id}/status/",
            {"status": "accepted"},
            format="json",
        )
        self.assertEqual(acc_res.status_code, 200)
        self.assertEqual(acc_res.json()["status"], "accepted")

        # Follow-up CRUD
        fu_create = doc_client.post(
            "/api/v1/recommendations/followups/",
            {
                "patient_id": str(patient.id),
                "task_type": "chronic_disease_review",
                "priority": "high",
                "due_date": str(timezone.localdate()),
                "reason": "Check antihypertensive adherence",
            },
            format="json",
        )
        self.assertEqual(fu_create.status_code, 201)
        fu_id = fu_create.json()["id"]

        fu_patch = doc_client.patch(
            f"/api/v1/recommendations/followups/{fu_id}/",
            {"status": "completed", "outcome_notes": "Patient taking medication daily"},
            format="json",
        )
        self.assertEqual(fu_patch.status_code, 200)
        self.assertEqual(fu_patch.json()["status"], "completed")

    def test_dashboard_overview_metrics_include_href(self):
        doc_client = self._client("doctor@demo.okenehealth.ng")
        res = doc_client.get("/api/v1/analytics/workspace-overview/")
        self.assertEqual(res.status_code, 200)
        metrics = res.json()["metrics"]
        self.assertTrue(len(metrics) > 0)
        for m in metrics:
            self.assertIn("href", m)
            self.assertTrue(m["href"].startswith("/"))
