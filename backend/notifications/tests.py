import os
from unittest.mock import patch

from django.core.management import call_command
from django.test import TestCase
from rest_framework.test import APIClient

from authentication.models import User
from facilities.models import Facility
from patients.models import Patient


class NotificationsEducationFeedbackTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_okene_demo", verbosity=0)

    def _auth_client(self, email: str) -> APIClient:
        user = User.objects.get(email=email)
        client = APIClient()
        client.force_authenticate(user=user)
        return client

    def test_ebira_validation_gate_notifications_and_feedback(self):
        chw = self._auth_client("chw@demo.okenehealth.ng")

        # Article without validator must not expose unvalidated Ebira text
        art_unval = chw.post(
            "/api/v1/notifications/education/",
            {
                "slug": "malaria-net-demo",
                "category": "malaria_prevention",
                "title_en": "Sleep Under Treated Nets",
                "summary_en": "Use LLIN every night.",
                "body_en": "Prevent malaria with insecticide-treated nets.",
                "title_ebira": "Draft Ebira Title",
                "body_ebira": "Draft Ebira Body",
                "ebira_translation_validated": True,
                "validated_by": "",
            },
            format="json",
        )
        self.assertEqual(art_unval.status_code, 201)
        self.assertFalse(art_unval.json()["ebira_available"])
        self.assertEqual(art_unval.json()["body_ebira"], "")

        # Validated Ebira article
        art_val = chw.post(
            "/api/v1/notifications/education/",
            {
                "slug": "anc-care-ebira",
                "category": "maternal_health",
                "title_en": "Attend 8 ANC Visits",
                "summary_en": "Regular antenatal checkups save lives.",
                "body_en": "Visit your Okene PHC early in pregnancy.",
                "title_ebira": "Enyinya ANC",
                "summary_ebira": "Enyinya ovure.",
                "body_ebira": "Va PHC Okene.",
                "ebira_translation_validated": True,
                "validated_by": "Mallam Ozigi (Ebira Health Educator)",
            },
            format="json",
        )
        self.assertEqual(art_val.status_code, 201)
        self.assertTrue(art_val.json()["ebira_available"])

        patient = Patient.objects.exclude(phone="").first()
        with patch.dict(os.environ, {"SMS_PROVIDER": ""}):
            send_res = chw.post(
                "/api/v1/notifications/send/",
                {
                    "patient_id": str(patient.id),
                    "channel": "sms",
                    "language": "ebira",
                    "notification_type": "anc_reminder",
                    "message": "Enyinya ANC reminder for tomorrow.",
                },
                format="json",
            )
        self.assertEqual(send_res.status_code, 201)
        self.assertEqual(send_res.json()["provider"], "unconfigured")
        self.assertEqual(send_res.json()["delivery_status"], "not_configured")

        # Anonymous feedback submission (public)
        anon = APIClient()
        facility = Facility.objects.filter(is_active=True).first()
        fb_res = anon.post(
            "/api/v1/notifications/feedback/",
            {
                "facility_id": str(facility.id),
                "is_anonymous": True,
                "waiting_time_rating": 4,
                "staff_responsiveness_rating": 5,
                "medicine_availability_rating": 4,
                "cleanliness_rating": 5,
                "accessibility_rating": 4,
                "overall_rating": 5,
                "comments": "Kind midwives at Okene Central PHC.",
            },
            format="json",
        )
        self.assertEqual(fb_res.status_code, 201)

        admin = self._auth_client("phcadmin@demo.okenehealth.ng")
        report_res = admin.get("/api/v1/notifications/feedback/")
        self.assertEqual(report_res.status_code, 200)
        self.assertGreaterEqual(report_res.json()["total_responses"], 1)
