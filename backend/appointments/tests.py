from datetime import timedelta
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from appointments.models import Appointment
from audit.services import verify_audit_chain
from facilities.models import Facility, ServiceCatalogue
from notifications.models import Notification
from patients.models import Patient
from recommendations.models import FollowUpTask, PreventiveAlert


class ModuleBSmartAppointmentAndQueueTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_okene_demo")

    def setUp(self):
        self.client = APIClient()
        self.today = timezone.localdate()

    def _auth_as(self, email: str):
        res = self.client.post(
            "/api/v1/auth/login/",
            {"identifier": email, "password": "OkeneHealth2026!"},
            format="json",
        )
        self.assertEqual(res.status_code, 200)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {res.json()['tokens']['access']}")

    def test_capability_gate_blocks_lab_booking_at_bariki_health_post(self):
        self._auth_as("patient@demo.okenehealth.ng")
        bariki = Facility.objects.get(code="OKN-BARIKI-HP")  # has_laboratory = False
        lab_srv = ServiceCatalogue.objects.get(code="SRV-LAB")

        res = self.client.post(
            "/api/v1/appointments/",
            {
                "facility_id": str(bariki.id),
                "service_id": str(lab_srv.id),
                "scheduled_date": (self.today + timedelta(days=1)).isoformat(),
            },
            format="json",
        )
        self.assertEqual(res.status_code, 400)
        self.assertIn("not currently configured", str(res.json()))

    def test_triage_priority_ordering_and_clinical_rbac_lifecycle(self):
        agassa = Facility.objects.get(code="OKN-AGASSA-PHC")
        gopd = ServiceCatalogue.objects.get(code="SRV-GOPD")
        amina = Patient.objects.get(first_name="Amina", last_name="Bello")
        ademu = Patient.objects.get(first_name="Momohjimoh", last_name="Ademu")

        # 1. Records Officer books & immediately checks in a routine walk-in for Ademu
        self._auth_as("records@demo.okenehealth.ng")
        walkin_res = self.client.post(
            "/api/v1/appointments/",
            {
                "patient_id": str(ademu.id),
                "facility_id": str(agassa.id),
                "service_id": str(gopd.id),
                "scheduled_date": self.today.isoformat(),
                "priority_tier": "walk_in",
                "immediate_checkin": True,
                "reason": "Routine cough check",
            },
            format="json",
        )
        self.assertEqual(walkin_res.status_code, 201)
        walkin_id = walkin_res.json()["id"]
        self.assertTrue(walkin_res.json()["queue_token"].startswith("GOPD-"))

        # Records Officer must be DENIED clinical triage assignment (RBAC rule)
        denied_triage = self.client.post(
            f"/api/v1/appointments/{walkin_id}/triage/",
            {"priority_tier": "emergency"},
            format="json",
        )
        self.assertEqual(denied_triage.status_code, 403)

        # 2. Nurse books & triages Amina as EMERGENCY -> Amina MUST jump to queue_position #1 ahead of earlier check-ins
        self._auth_as("nurse@demo.okenehealth.ng")
        emerg_book = self.client.post(
            "/api/v1/appointments/",
            {
                "patient_id": str(amina.id),
                "facility_id": str(agassa.id),
                "service_id": str(gopd.id),
                "scheduled_date": self.today.isoformat(),
                "immediate_checkin": True,
                "reason": "Acute severe headache in pregnancy",
            },
            format="json",
        )
        self.assertEqual(emerg_book.status_code, 201)
        emerg_id = emerg_book.json()["id"]

        triage_res = self.client.post(
            f"/api/v1/appointments/{emerg_id}/triage/",
            {"priority_tier": "emergency", "reason_note": "BP 160/105 — urgent review"},
            format="json",
        )
        self.assertEqual(triage_res.status_code, 200)
        self.assertEqual(triage_res.json()["queue_position"], 1)

        # 3. Public waiting-room board exposes queue tokens ONLY (zero patient names!)
        self.client.credentials()  # Unauthenticated public TV monitor
        pub_res = self.client.get(f"/api/v1/appointments/queue-board/?mode=public_display&facility={agassa.id}")
        self.assertEqual(pub_res.status_code, 200)
        pub_json = pub_res.json()
        self.assertEqual(pub_json["mode"], "public_display")
        self.assertNotIn("Amina", str(pub_json))
        self.assertEqual(pub_json["waiting_queue"][0]["priority_tier"], "emergency")

        # 4. Clinician starts and completes consultation -> timestamps & waiting/consultation durations recorded
        self._auth_as("doctor@demo.okenehealth.ng")
        start_res = self.client.post(f"/api/v1/appointments/{emerg_id}/start-consultation/")
        self.assertEqual(start_res.status_code, 200)
        self.assertEqual(start_res.json()["status"], "in_consultation")

        comp_res = self.client.post(f"/api/v1/appointments/{emerg_id}/complete/")
        self.assertEqual(comp_res.status_code, 200)
        self.assertEqual(comp_res.json()["status"], "completed")
        self.assertIsNotNone(comp_res.json()["waiting_minutes"])
        self.assertIsNotNone(comp_res.json()["consultation_minutes"])

    def test_patient_online_booking_reschedule_cancel_and_missed_alert_engine(self):
        agassa = Facility.objects.get(code="OKN-AGASSA-PHC")
        gopd = ServiceCatalogue.objects.get(code="SRV-GOPD")
        anc = ServiceCatalogue.objects.get(code="SRV-ANC")
        amina = Patient.objects.get(first_name="Amina", last_name="Bello")

        # Patient books online for 3 days from today
        self._auth_as("patient@demo.okenehealth.ng")
        book_res = self.client.post(
            "/api/v1/appointments/",
            {
                "facility_id": str(agassa.id),
                "service_id": str(gopd.id),
                "scheduled_date": (self.today + timedelta(days=3)).isoformat(),
                "reason": "General nutrition check",
            },
            format="json",
        )
        self.assertEqual(book_res.status_code, 201)
        apt_id = book_res.json()["id"]
        self.assertTrue(Notification.objects.filter(patient=amina, notification_type="APPOINTMENT_CONFIRMED").exists())

        # Patient reschedules to 5 days from today
        resched = self.client.post(
            f"/api/v1/appointments/{apt_id}/reschedule/",
            {"scheduled_date": (self.today + timedelta(days=5)).isoformat()},
            format="json",
        )
        self.assertEqual(resched.status_code, 201)
        new_apt_id = resched.json()["id"]

        # Patient cancels rescheduled booking
        cancel_res = self.client.post(
            f"/api/v1/appointments/{new_apt_id}/cancel/",
            {"cancellation_reason": "Travelling out of Okene ward"},
            format="json",
        )
        self.assertEqual(cancel_res.status_code, 200)
        self.assertEqual(cancel_res.json()["status"], "cancelled")

        # Simulate 2 past unattended scheduled visits -> process-missed must mark both missed,
        # create 2 CHW follow-up tasks, and raise RULE_MISSED_APPOINTMENTS_2PLUS PreventiveAlert!
        Appointment.objects.create(
            patient=amina,
            facility=agassa,
            service=gopd,
            scheduled_date=self.today - timedelta(days=6),
            status="scheduled",
        )
        Appointment.objects.create(
            patient=amina,
            facility=agassa,
            service=anc,
            scheduled_date=self.today - timedelta(days=2),
            status="scheduled",
        )

        self._auth_as("phcadmin@demo.okenehealth.ng")
        sweep = self.client.post("/api/v1/appointments/process-missed/")
        self.assertEqual(sweep.status_code, 200)
        self.assertEqual(sweep.json()["marked_missed"], 2)
        self.assertGreaterEqual(sweep.json()["follow_up_tasks_created"], 2)
        self.assertTrue(
            PreventiveAlert.objects.filter(patient=amina, rule_id="RULE_MISSED_APPOINTMENTS_2PLUS").exists()
        )
        self.assertTrue(FollowUpTask.objects.filter(patient=amina, task_type="missed_anc").exists())
        self.assertTrue(verify_audit_chain()["valid"])

    def test_patient_voice_booking_stores_audio_and_transcript(self):
        self._auth_as("patient@demo.okenehealth.ng")
        agassa = Facility.objects.get(code="OKN-AGASSA-PHC")
        gopd = ServiceCatalogue.objects.get(code="SRV-GOPD")
        audio_payload = b"OggS\x00\x02dummy-voice-booking-audio-bytes"
        audio_file = SimpleUploadedFile("voice-booking.webm", audio_payload, content_type="audio/webm")

        res = self.client.post(
            "/api/v1/appointments/",
            {
                "facility_id": str(agassa.id),
                "service_id": str(gopd.id),
                "scheduled_date": (self.today + timedelta(days=1)).isoformat(),
                "booking_channel": "patient_voice",
                "reason": "I have a headache since yesterday",
                "voice_transcript": "I want to visit Agassa PHC tomorrow because I have a headache since yesterday",
                "voice_duration_seconds": 6,
                "voice_recording": audio_file,
            },
            format="multipart",
        )
        self.assertEqual(res.status_code, 201, res.content)
        data = res.json()
        self.assertEqual(data["booking_channel"], "patient_voice")
        self.assertTrue(data["has_voice_recording"])
        self.assertEqual(data["voice_duration_seconds"], 6)
        self.assertIn("headache since yesterday", data["voice_transcript"])
        self.assertEqual(data["voice_recording_url"], f"/api/v1/appointments/{data['id']}/voice-recording/")

        # Patient can stream their own voice recording with Range headers
        audio_res = self.client.get(data["voice_recording_url"])
        self.assertEqual(audio_res.status_code, 200)
        self.assertEqual(audio_res.content, audio_payload)
        self.assertEqual(audio_res["Content-Type"], "audio/webm")
        self.assertEqual(audio_res["Accept-Ranges"], "bytes")
        self.assertEqual(audio_res["Content-Length"], str(len(audio_payload)))

        # HEAD request returns headers without body
        head_res = self.client.head(data["voice_recording_url"])
        self.assertEqual(head_res.status_code, 200)
        self.assertEqual(head_res["Accept-Ranges"], "bytes")
        self.assertEqual(head_res["Content-Length"], str(len(audio_payload)))

        # HTTP Range (206 Partial Content) for seeking and Safari/mobile playback
        range_res = self.client.get(data["voice_recording_url"], HTTP_RANGE="bytes=0-9")
        self.assertEqual(range_res.status_code, 206)
        self.assertEqual(range_res.content, audio_payload[:10])
        self.assertEqual(range_res["Content-Range"], f"bytes 0-9/{len(audio_payload)}")
        self.assertEqual(range_res["Content-Length"], "10")

        # Out-of-bounds Range returns 416
        bad_range = self.client.get(data["voice_recording_url"], HTTP_RANGE="bytes=99999-100000")
        self.assertEqual(bad_range.status_code, 416)

        # Facility nurse can also stream the patient's voice recording
        self._auth_as("nurse@demo.okenehealth.ng")
        staff_audio_res = self.client.get(data["voice_recording_url"])
        self.assertEqual(staff_audio_res.status_code, 200)
        self.assertEqual(staff_audio_res.content, audio_payload)

        # Unauthenticated request is rejected
        self.client.credentials()
        unauth_res = self.client.get(data["voice_recording_url"])
        self.assertEqual(unauth_res.status_code, 401)

    def test_voice_recording_repairs_missing_ebml_leading_byte(self):
        """Legacy/corrupted WebM recordings missing leading 0x1a byte are transparently repaired when served."""
        agassa = Facility.objects.get(code="OKN-AGASSA-PHC")
        gopd = ServiceCatalogue.objects.get(code="SRV-GOPD")
        amina = Patient.objects.get(first_name="Amina", last_name="Bello")
        truncated_webm = b"\x45\xdf\xa3\x9f\x42\x86\x81\x01\x42\x82\x84webm"
        apt = Appointment.objects.create(
            patient=amina,
            facility=agassa,
            service=gopd,
            scheduled_date=self.today + timedelta(days=2),
            booking_channel="patient_voice",
            voice_recording_bytes=truncated_webm,
            voice_recording_mime="audio/webm",
            voice_recording_name="voice-booking.webm",
            voice_recording_size=len(truncated_webm),
            voice_duration_seconds=4,
        )

        self._auth_as("patient@demo.okenehealth.ng")
        res = self.client.get(f"/api/v1/appointments/{apt.id}/voice-recording/")
        self.assertEqual(res.status_code, 200)
        self.assertTrue(res.content.startswith(b"\x1a\x45\xdf\xa3"))
        self.assertEqual(res["Content-Type"], "audio/webm")
        self.assertEqual(res["Content-Length"], str(len(truncated_webm) + 1))
