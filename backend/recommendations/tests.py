from django.core.management import call_command
from django.test import TestCase
from rest_framework.test import APIClient

from authentication.models import User


class RecommendationEngineTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_okene_demo", verbosity=0)

    def _auth_client(self, email: str) -> APIClient:
        user = User.objects.get(email=email)
        client = APIClient()
        client.force_authenticate(user=user)
        return client

    def test_rule_config_evaluation_review_and_ml_gate(self):
        doc = self._auth_client("doctor@demo.okenehealth.ng")

        rules_res = doc.get("/api/v1/recommendations/rules/")
        self.assertEqual(rules_res.status_code, 200)
        self.assertGreaterEqual(len(rules_res.json()["results"]), 5)

        upd = doc.patch(
            "/api/v1/recommendations/rules/RULE_ANC_ELEVATED_BP/",
            {"threshold_config": {"systolic_min": 135, "diastolic_min": 85}},
            format="json",
        )
        self.assertEqual(upd.status_code, 200)
        self.assertEqual(upd.json()["threshold_config"]["systolic_min"], 135)

        eval_res = doc.post("/api/v1/recommendations/evaluate/", {}, format="json")
        self.assertEqual(eval_res.status_code, 200)

        alerts_res = doc.get("/api/v1/recommendations/alerts/")
        self.assertEqual(alerts_res.status_code, 200)
        alerts = alerts_res.json()["results"]
        if alerts:
            rev = doc.post(
                f"/api/v1/recommendations/alerts/{alerts[0]['id']}/review/",
                {"status": "reviewed_actioned", "review_notes": "Reviewed by Medical Officer."},
                format="json",
            )
            self.assertEqual(rev.status_code, 200)
            self.assertEqual(rev.json()["status"], "reviewed_actioned")

        ml_res = doc.get("/api/v1/recommendations/ml-readiness/")
        self.assertEqual(ml_res.status_code, 200)
        self.assertEqual(ml_res.json()["ml_gate"]["mode"], "rule_based_fallback")
