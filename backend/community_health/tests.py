from django.core.management import call_command
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from authentication.models import User


class CommunityHealthTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_okene_demo", verbosity=0)

    def _auth_client(self, email: str) -> APIClient:
        user = User.objects.get(email=email)
        client = APIClient()
        client.force_authenticate(user=user)
        return client

    def test_household_visit_and_outreach_workflow(self):
        chw = self._auth_client("chw@demo.okenehealth.ng")

        hh_res = chw.post(
            "/api/v1/community/households/",
            {
                "ward": "Bariki",
                "community": "Check-Point Quarters",
                "head_of_household_name": "Mallam Salihu Abdul",
                "phone": "08031234567",
                "has_treated_mosquito_nets": True,
                "water_source": "Borehole",
                "sanitation_type": "Flush Toilet",
            },
            format="json",
        )
        self.assertEqual(hh_res.status_code, 201)
        hh_id = hh_res.json()["id"]

        visit_res = chw.post(
            "/api/v1/community/visits/",
            {
                "household_id": hh_id,
                "visit_date": str(timezone.localdate()),
                "purpose": "Routine ANC & Under-5 screening",
                "pregnant_women_identified": 1,
                "under_five_children_checked": 2,
                "findings": "All children up to date on NPI schedule.",
            },
            format="json",
        )
        self.assertEqual(visit_res.status_code, 201)

        outreach_res = chw.post(
            "/api/v1/community/outreaches/",
            {
                "ward": "Bariki",
                "community": "Obehira Road",
                "activity_type": "community_screening",
                "title": "Malaria & BP Community Screening",
                "scheduled_date": str(timezone.localdate()),
            },
            format="json",
        )
        self.assertEqual(outreach_res.status_code, 201)
        outreach_id = outreach_res.json()["id"]

        comp_res = chw.post(
            f"/api/v1/community/outreaches/{outreach_id}/complete/",
            {"participants_count": 45, "screened_count": 38, "referrals_generated": 4},
            format="json",
        )
        self.assertEqual(comp_res.status_code, 200)
        self.assertEqual(comp_res.json()["status"], "completed")

        lga = self._auth_client("supervisor@demo.okenehealth.ng")
        lga_hh = lga.get("/api/v1/community/households/")
        self.assertEqual(lga_hh.status_code, 200)
        self.assertTrue(lga_hh.json()["deidentified_mode"])
        self.assertEqual(lga_hh.json()["results"], [])
