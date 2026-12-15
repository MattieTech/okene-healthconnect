from datetime import date, timedelta

from django.core.management import call_command
from django.test import TestCase
from rest_framework.test import APIClient

from appointments.models import Appointment
from authentication.models import User, UserRole
from facilities.models import Facility, ServiceCatalogue
from patients.models import Patient


class StaffFacilityAssignmentAndRoutingTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_okene_demo", verbosity=0)
        cls.bariki = Facility.objects.get(code="OKN-BARIKI-HP")
        cls.agassa = Facility.objects.get(code="OKN-AGASSA-PHC")
        cls.service = ServiceCatalogue.objects.filter(is_active=True, requires_capability="").first()
        cls.sysadmin = User.objects.get(email="sysadmin@demo.okenehealth.ng")
        cls.patient_user = User.objects.get(email="patient@demo.okenehealth.ng")
        cls.patient = Patient.objects.get(portal_user=cls.patient_user)

    def _client_for(self, user: User) -> APIClient:
        c = APIClient()
        c.force_authenticate(user=user)
        return c

    def test_staff_facility_assignment_persistence_and_revocation(self):
        admin_client = self._client_for(self.sysadmin)

        # 1. Create staff assigned specifically to Bariki Health Post / Centre
        create_res = admin_client.post(
            "/api/v1/auth/staff-accounts/",
            {
                "email": "bariki.nurse@okenehealth.ng",
                "phone": "+2348039990011",
                "first_name": "Amina",
                "last_name": "Sule",
                "role": UserRole.NURSE_MIDWIFE,
                "assignment_scope": "facility",
                "facility_id": str(self.bariki.id),
                "password": "StrongPassword2026!",
            },
            format="json",
        )
        self.assertEqual(create_res.status_code, 201, create_res.content)
        staff_id = create_res.json()["id"]
        self.assertEqual(create_res.json()["facility"], str(self.bariki.id))
        self.assertEqual(create_res.json()["facility_name"], self.bariki.name)

        # 2. Staff logs in via /auth/staff/login/ and checks /auth/me/
        anon = APIClient()
        login_res = anon.post(
            "/api/v1/auth/staff/login/",
            {"identifier": "bariki.nurse@okenehealth.ng", "password": "StrongPassword2026!"},
            format="json",
        )
        self.assertEqual(login_res.status_code, 200)
        self.assertEqual(login_res.json()["user"]["facility"], str(self.bariki.id))
        self.assertEqual(login_res.json()["user"]["facility_name"], self.bariki.name)

        access_token = login_res.json()["tokens"]["access"]
        staff_client = APIClient()
        staff_client.credentials(HTTP_AUTHORIZATION=f"Bearer {access_token}")

        me_res = staff_client.get("/api/v1/auth/me/")
        self.assertEqual(me_res.status_code, 200)
        self.assertEqual(me_res.json()["user"]["facility"], str(self.bariki.id))

        # 3. Updating staff role without passing facility_id must NOT wipe Bariki assignment
        role_upd = admin_client.patch(
            f"/api/v1/auth/staff-accounts/{staff_id}/",
            {"role": UserRole.CLINICIAN},
            format="json",
        )
        self.assertEqual(role_upd.status_code, 200)
        self.assertEqual(role_upd.json()["facility"], str(self.bariki.id))

        # 4. Patient books via voice at Bariki for tomorrow
        tomorrow = (date.today() + timedelta(days=1)).isoformat()
        pat_client = self._client_for(self.patient_user)
        book_res = pat_client.post(
            "/api/v1/appointments/",
            {
                "patient_id": str(self.patient.id),
                "facility_id": str(self.bariki.id),
                "service_id": str(self.service.id),
                "scheduled_date": tomorrow,
                "booking_channel": "patient_voice",
                "reason": "I want to visit Bariki Health Centre tomorrow because I have a headache.",
            },
            format="json",
        )
        self.assertEqual(book_res.status_code, 201, book_res.content)
        apt_id = book_res.json()["id"]
        self.assertEqual(book_res.json()["facility"], str(self.bariki.id))
        self.assertEqual(book_res.json()["booking_channel"], "patient_voice")

        # 5. Bariki staff sees the appointment; Agassa staff does NOT
        bariki_staff = User.objects.get(pk=staff_id)
        bariki_client = self._client_for(bariki_staff)
        bariki_apts = bariki_client.get(f"/api/v1/appointments/?date={tomorrow}")
        self.assertEqual(bariki_apts.status_code, 200)
        self.assertEqual(bariki_apts.json()["facility"]["id"], str(self.bariki.id))
        self.assertIn(apt_id, [a["id"] for a in bariki_apts.json()["results"]])

        agassa_doc = User.objects.get(email="doctor@demo.okenehealth.ng")
        self.assertEqual(agassa_doc.facility_id, self.agassa.id)
        agassa_client = self._client_for(agassa_doc)
        agassa_apts = agassa_client.get(f"/api/v1/appointments/?date={tomorrow}")
        self.assertEqual(agassa_apts.status_code, 200)
        self.assertNotIn(apt_id, [a["id"] for a in agassa_apts.json()["results"]])

        # Agassa staff cannot check-in or modify Bariki appointment
        cross_fac = agassa_client.post(f"/api/v1/appointments/{apt_id}/check-in/")
        self.assertEqual(cross_fac.status_code, 403)

        # 6. Admin unassigns Bariki from staff -> staff loses access immediately (no Agassa fallback!)
        revoke_res = admin_client.patch(
            f"/api/v1/auth/staff-accounts/{staff_id}/",
            {"assignment_scope": "facility", "facility_id": None},
            format="json",
        )
        self.assertEqual(revoke_res.status_code, 200)
        self.assertIsNone(revoke_res.json()["facility"])

        bariki_staff.refresh_from_db()
        revoked_client = self._client_for(bariki_staff)
        after_revoke_apts = revoked_client.get(f"/api/v1/appointments/?date={tomorrow}")
        self.assertEqual(after_revoke_apts.status_code, 200)
        self.assertIsNone(after_revoke_apts.json()["facility"])
        self.assertEqual(after_revoke_apts.json()["results"], [])

        # Old JWT token is also invalidated by token_version bump
        stale_me = staff_client.get("/api/v1/auth/me/")
        self.assertEqual(stale_me.status_code, 401)

    def test_ml_readiness_does_not_fabricate_metrics(self):
        doc = User.objects.get(email="doctor@demo.okenehealth.ng")
        res = self._client_for(doc).get("/api/v1/recommendations/ml-readiness/")
        self.assertEqual(res.status_code, 200)
        gate = res.json()["ml_gate"]
        self.assertFalse(gate["model_trained"])
        self.assertFalse(gate["ml_active"])
        self.assertIsNone(gate["evaluation_metrics"])
