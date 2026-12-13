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

    def test_staff_crud_multirole_assignments_and_deactivation_revocation(self):
        sysadmin = self._client("sysadmin@demo.okenehealth.ng")
        facilities = list(Facility.objects.filter(is_active=True)[:2])
        self.assertGreaterEqual(len(facilities), 2)

        # 1. Create staff with primary + secondary role + multi-facility assignment
        create_res = sysadmin.post(
            "/api/v1/auth/staff-accounts/",
            {
                "first_name": "Amina",
                "last_name": "Suleiman",
                "email": "amina.multi@okenehealth.ng",
                "phone": "08035551122",
                "role": "phc_admin",
                "secondary_roles": ["lga_supervisor", "clinician"],
                "assignment_scope": "multi_facility",
                "facility_ids": [str(facilities[0].id), str(facilities[1].id)],
                "assigned_ward": "Bariki",
                "password": "StrongPassword2026!",
            },
            format="json",
        )
        self.assertEqual(create_res.status_code, 201, create_res.content)
        staff_data = create_res.json()
        staff_id = staff_data["id"]
        self.assertEqual(staff_data["role"], "phc_admin")
        self.assertEqual(staff_data["all_roles"], ["phc_admin", "lga_supervisor", "clinician"])
        self.assertEqual(len(staff_data["assigned_facilities"]), 2)
        self.assertNotIn("Unassigned", staff_data["assignment_label"])

        # 2. Log in with newly created account & verify JWT + workspace overview
        anon = APIClient()
        login_res = anon.post(
            "/api/v1/auth/staff/login/",
            {"identifier": "amina.multi@okenehealth.ng", "password": "StrongPassword2026!"},
            format="json",
        )
        self.assertEqual(login_res.status_code, 200)
        access = login_res.json()["tokens"]["access"]
        refresh = login_res.json()["tokens"]["refresh"]
        self.assertEqual(login_res.json()["user"]["all_roles"], ["phc_admin", "lga_supervisor", "clinician"])

        staff_client = APIClient()
        staff_client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")
        ov_res = staff_client.get("/api/v1/analytics/workspace-overview/")
        self.assertEqual(ov_res.status_code, 200)
        self.assertNotIn("Unassigned", ov_res.json()["scope_label"])

        # 3. Edit staff details + switch to LGA-wide scope
        patch_res = sysadmin.patch(
            f"/api/v1/auth/staff-accounts/{staff_id}/",
            {
                "first_name": "Amina-Edited",
                "secondary_roles": ["lga_supervisor"],
                "assignment_scope": "lga_wide",
                "assigned_lga": "Okene",
            },
            format="json",
        )
        self.assertEqual(patch_res.status_code, 200)
        self.assertEqual(patch_res.json()["first_name"], "Amina-Edited")
        self.assertEqual(patch_res.json()["all_roles"], ["phc_admin", "lga_supervisor"])
        self.assertEqual(patch_res.json()["assignment_scope"], "lga_wide")

        # 4. Deactivate account -> existing token, refresh token, and login MUST all fail
        deact_res = sysadmin.post(f"/api/v1/auth/staff-accounts/{staff_id}/toggle-active/")
        self.assertEqual(deact_res.status_code, 200)
        self.assertFalse(deact_res.json()["is_active"])

        blocked_me = staff_client.get("/api/v1/auth/me/")
        self.assertEqual(blocked_me.status_code, 401)

        blocked_refresh = anon.post("/api/v1/auth/refresh/", {"refresh": refresh}, format="json")
        self.assertEqual(blocked_refresh.status_code, 401)

        blocked_login = anon.post(
            "/api/v1/auth/staff/login/",
            {"identifier": "amina.multi@okenehealth.ng", "password": "StrongPassword2026!"},
            format="json",
        )
        self.assertEqual(blocked_login.status_code, 403)
        self.assertIn("deactivated", blocked_login.json()["detail"].lower())

        # 5. Reactivate account -> login works again
        react_res = sysadmin.post(f"/api/v1/auth/staff-accounts/{staff_id}/toggle-active/")
        self.assertEqual(react_res.status_code, 200)
        self.assertTrue(react_res.json()["is_active"])

        relogin = anon.post(
            "/api/v1/auth/staff/login/",
            {"identifier": "amina.multi@okenehealth.ng", "password": "StrongPassword2026!"},
            format="json",
        )
        self.assertEqual(relogin.status_code, 200)

        # 6. Delete clean test staff account (no clinical records)
        del_res = sysadmin.delete(f"/api/v1/auth/staff-accounts/{staff_id}/")
        self.assertEqual(del_res.status_code, 204)
        self.assertFalse(User.objects.filter(pk=staff_id).exists())
