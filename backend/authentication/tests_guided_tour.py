from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from .models import User, UserRole


class GuidedTourProgressTests(APITestCase):
    def setUp(self):
        self.url = reverse("auth-guided-tour")
        self.me_url = reverse("auth-me")
        self.patient = User.objects.create_user(
            email="tourpatient@demo.okenehealth.ng",
            phone="08039990001",
            password="OkeneHealth2026!",
            first_name="Amina",
            last_name="Ibrahim",
            role=UserRole.PATIENT,
        )
        self.clinician = User.objects.create_user(
            email="tourdoctor@demo.okenehealth.ng",
            phone="08039990002",
            password="OkeneHealth2026!",
            first_name="Sadiq",
            last_name="Musa",
            role=UserRole.CLINICIAN,
            secondary_roles=[UserRole.PHC_ADMIN],
        )

    def test_requires_authentication(self):
        res = self.client.get(self.url)
        self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_patient_can_skip_complete_and_restart_tour(self):
        self.client.force_authenticate(user=self.patient)

        # Initial state is empty dict
        res = self.client.get(self.url)
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data["guided_tour_progress"], {})

        # Skip tour
        res_skip = self.client.patch(
            self.url,
            {"role": "patient", "status": "skipped", "current_step": 1, "total_steps": 8},
            format="json",
        )
        self.assertEqual(res_skip.status_code, status.HTTP_200_OK)
        self.assertEqual(res_skip.data["role_progress"]["status"], "skipped")
        self.assertIsNotNone(res_skip.data["role_progress"]["skipped_at"])

        # Complete tour
        res_done = self.client.post(
            self.url,
            {"role": "patient", "status": "completed", "current_step": 7, "total_steps": 8},
            format="json",
        )
        self.assertEqual(res_done.status_code, status.HTTP_200_OK)
        self.assertEqual(res_done.data["role_progress"]["status"], "completed")
        self.assertIsNotNone(res_done.data["role_progress"]["completed_at"])

        # Verify /auth/me/ returns persisted progress
        res_me = self.client.get(self.me_url)
        self.assertEqual(res_me.status_code, status.HTTP_200_OK)
        self.assertEqual(
            res_me.data["user"]["guided_tour_progress"]["patient"]["status"],
            "completed",
        )

        # Restart tour
        res_reset = self.client.patch(
            self.url,
            {"role": "patient", "status": "not_started", "current_step": 0, "total_steps": 8},
            format="json",
        )
        self.assertEqual(res_reset.status_code, status.HTTP_200_OK)
        self.assertEqual(res_reset.data["role_progress"]["status"], "not_started")
        self.assertEqual(res_reset.data["role_progress"]["current_step"], 0)

    def test_role_progress_isolated_and_forbidden_for_unassigned_role(self):
        self.client.force_authenticate(user=self.clinician)

        # Clinician cannot update system_admin tour
        res_forbidden = self.client.patch(
            self.url,
            {"role": "system_admin", "status": "completed", "current_step": 5},
            format="json",
        )
        self.assertEqual(res_forbidden.status_code, status.HTTP_403_FORBIDDEN)

        # Clinician can track primary and secondary role independently
        self.client.patch(
            self.url,
            {"role": "clinician", "status": "completed", "current_step": 7},
            format="json",
        )
        self.client.patch(
            self.url,
            {"role": "phc_admin", "status": "skipped", "current_step": 0},
            format="json",
        )
        res = self.client.get(self.url)
        self.assertEqual(res.data["guided_tour_progress"]["clinician"]["status"], "completed")
        self.assertEqual(res.data["guided_tour_progress"]["phc_admin"]["status"], "skipped")
