from datetime import timedelta
from django.core.management import call_command
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from authentication.models import User


class OfflinePwaSyncAndRevocationTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_okene_demo", verbosity=0)

    def _auth_client(self, email: str) -> APIClient:
        user = User.objects.get(email=email)
        client = APIClient()
        client.force_authenticate(user=user)
        return client

    def test_device_register_sync_conflict_and_remote_revocation(self):
        chw = self._auth_client("chw@demo.okenehealth.ng")

        reg = chw.post(
            "/api/v1/auth/offline-devices/",
            {"device_id": "tab-okene-01", "device_label": "CHW Field Tablet 1"},
            format="json",
        )
        self.assertEqual(reg.status_code, 201)
        device_pk = reg.json()["id"]

        now = timezone.now()
        sync1 = chw.post(
            "/api/v1/auth/offline-sync/",
            {
                "device_id": "tab-okene-01",
                "records": [
                    {
                        "client_record_id": "rec-001",
                        "record_type": "household_visit",
                        "client_captured_at": now.isoformat(),
                        "payload": {"ward": "Bariki", "notes": "Initial offline capture"},
                    }
                ],
            },
            format="json",
        )
        self.assertEqual(sync1.status_code, 200)
        self.assertEqual(sync1.json()["synced_ids"], ["rec-001"])

        # Older client capture on existing record triggers conflict
        older_ts = (now - timedelta(minutes=10)).isoformat()
        sync_conflict = chw.post(
            "/api/v1/auth/offline-sync/",
            {
                "device_id": "tab-okene-01",
                "records": [
                    {
                        "client_record_id": "rec-001",
                        "record_type": "household_visit",
                        "client_captured_at": older_ts,
                        "payload": {"ward": "Bariki", "notes": "Stale edit"},
                    }
                ],
            },
            format="json",
        )
        self.assertEqual(sync_conflict.status_code, 200)
        self.assertEqual(len(sync_conflict.json()["conflicts"]), 1)

        # PHC Admin remotely revokes lost tablet
        admin = self._auth_client("phcadmin@demo.okenehealth.ng")
        rev = admin.post(f"/api/v1/auth/offline-devices/{device_pk}/revoke/", {}, format="json")
        self.assertEqual(rev.status_code, 200)
        self.assertTrue(rev.json()["is_revoked"])

        # Subsequent sync from revoked device is blocked with 403 DEVICE_REVOKED
        blocked = chw.post(
            "/api/v1/auth/offline-sync/",
            {"device_id": "tab-okene-01", "records": []},
            format="json",
        )
        self.assertEqual(blocked.status_code, 403)
        self.assertEqual(blocked.json()["code"], "DEVICE_REVOKED")
