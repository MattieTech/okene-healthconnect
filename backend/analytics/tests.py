from django.core.management import call_command
from django.test import TestCase
from rest_framework.test import APIClient

from authentication.models import User


class OperationalAnalyticsTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_okene_demo", verbosity=0)

    def _auth_client(self, email: str) -> APIClient:
        user = User.objects.get(email=email)
        client = APIClient()
        client.force_authenticate(user=user)
        return client

    def test_operational_report_and_nhmis_csv_export(self):
        lga = self._auth_client("supervisor@demo.okenehealth.ng")
        rep = lga.get("/api/v1/analytics/operational-report/?period=monthly")
        self.assertEqual(rep.status_code, 200)
        self.assertEqual(len(rep.json()["nhmis_rows"]), 12)
        self.assertGreaterEqual(len(rep.json()["facility_breakdown"]), 1)

        csv_res = lga.get("/api/v1/analytics/operational-report/?period=weekly&export=csv")
        self.assertEqual(csv_res.status_code, 200)
        self.assertIn("text/csv", csv_res["Content-Type"])
        self.assertIn("NHMIS-01", csv_res.content.decode("utf-8"))
