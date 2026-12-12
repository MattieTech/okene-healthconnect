from django.core.management.base import BaseCommand
from django.db import transaction
from django.db.models import Q

from appointments.models import Appointment
from audit.models import AuditLog
from authentication.models import OfflineDevice, OfflineSyncRecord, PasswordResetOtp, User
from child_health.models import GrowthMeasurement
from community_health.models import CommunityOutreach, Household
from consultations.models import (
    Diagnosis,
    TelehealthCallSession,
    TelehealthMessage,
    Visit,
    VitalSign,
)
from immunisation.models import ImmunisationRecord
from laboratory.models import LabRequest
from maternal_health.models import ANCEpisode, ANCVisit, FamilyPlanningRecord, PostnatalVisit
from notifications.models import Notification, PatientFeedback
from patients.models import Allergy, MedicalHistory, Patient, PatientConsent, PatientContact
from pharmacy.models import DispensingRecord, Prescription, PrescriptionItem
from recommendations.models import FollowUpTask, PreventiveAlert
from referrals.models import CounterReferral, Referral


class Command(BaseCommand):
    help = (
        "Safely removes [SYNTHETIC DEMO] patients, @demo.okenehealth.ng accounts, and their "
        "linked demo clinical records while preserving real users, real patients, facilities, "
        "recommendation rules, and health education articles."
    )

    def add_arguments(self, parser):
        parser.add_argument(
            "--dry-run",
            action="store_true",
            help="Report counts of demo records that would be removed without modifying the database.",
        )

    @transaction.atomic
    def handle(self, *args, **options):
        dry_run: bool = options["dry_run"]

        demo_patients = Patient.objects.filter(is_synthetic_demo=True)
        demo_users = User.objects.filter(email__iendswith="@demo.okenehealth.ng")
        demo_households = Household.objects.filter(is_synthetic_demo=True)
        demo_outreach = CommunityOutreach.objects.filter(lead_chw__in=demo_users)

        summary = {
            "demo_patients": demo_patients.count(),
            "demo_users": demo_users.count(),
            "demo_households": demo_households.count(),
            "demo_outreach": demo_outreach.count(),
            "demo_appointments": Appointment.objects.filter(patient__in=demo_patients).count(),
            "demo_visits": Visit.objects.filter(patient__in=demo_patients).count(),
            "demo_referrals": Referral.objects.filter(patient__in=demo_patients).count(),
            "demo_notifications": Notification.objects.filter(patient__in=demo_patients).count(),
        }

        if dry_run:
            self.stdout.write(self.style.WARNING(f"[DRY RUN] Would remove: {summary}"))
            return

        # Delete dependent clinical records for demo patients in FK-safe order
        TelehealthCallSession.objects.filter(visit__patient__in=demo_patients).delete()
        TelehealthMessage.objects.filter(visit__patient__in=demo_patients).delete()
        CounterReferral.objects.filter(referral__patient__in=demo_patients).delete()
        Referral.objects.filter(patient__in=demo_patients).delete()
        DispensingRecord.objects.filter(prescription_item__prescription__patient__in=demo_patients).delete()
        PrescriptionItem.objects.filter(prescription__patient__in=demo_patients).delete()
        Prescription.objects.filter(patient__in=demo_patients).delete()
        LabRequest.objects.filter(patient__in=demo_patients).delete()
        ImmunisationRecord.objects.filter(patient__in=demo_patients).delete()
        GrowthMeasurement.objects.filter(patient__in=demo_patients).delete()
        ANCVisit.objects.filter(anc_episode__patient__in=demo_patients).delete()
        ANCEpisode.objects.filter(patient__in=demo_patients).delete()
        PostnatalVisit.objects.filter(
            Q(mother_patient__in=demo_patients) | Q(newborn_patient__in=demo_patients)
        ).delete()
        FamilyPlanningRecord.objects.filter(patient__in=demo_patients).delete()
        Diagnosis.objects.filter(visit__patient__in=demo_patients).delete()
        VitalSign.objects.filter(patient__in=demo_patients).delete()
        Visit.objects.filter(patient__in=demo_patients).delete()
        Appointment.objects.filter(patient__in=demo_patients).delete()
        FollowUpTask.objects.filter(patient__in=demo_patients).delete()
        PreventiveAlert.objects.filter(patient__in=demo_patients).delete()
        Notification.objects.filter(patient__in=demo_patients).delete()
        PatientFeedback.objects.filter(patient__in=demo_patients).delete()
        MedicalHistory.objects.filter(patient__in=demo_patients).delete()
        Allergy.objects.filter(patient__in=demo_patients).delete()
        PatientContact.objects.filter(patient__in=demo_patients).delete()
        PatientConsent.objects.filter(patient__in=demo_patients).delete()
        demo_patients.delete()

        demo_outreach.delete()
        demo_households.delete()

        # Clean up demo users if they have no remaining non-demo clinical references
        deleted_users = 0
        deactivated_users = 0
        for u in demo_users:
            Notification.objects.filter(recipient_user=u).delete()
            PasswordResetOtp.objects.filter(user=u).delete()
            OfflineSyncRecord.objects.filter(user=u).delete()
            OfflineDevice.objects.filter(user=u).delete()
            has_clinical_refs = (
                Visit.objects.filter(attending_staff=u).exists()
                or Appointment.objects.filter(booked_by=u).exists()
                or Referral.objects.filter(referred_by=u).exists()
                or AuditLog.objects.filter(actor_user=u).exists()
            )
            if has_clinical_refs:
                if u.is_active:
                    u.is_active = False
                    u.save(update_fields=["is_active"])
                    deactivated_users += 1
            else:
                u.delete()
                deleted_users += 1

        self.stdout.write(
            self.style.SUCCESS(
                f"Purged demo records: {summary}. Demo users deleted={deleted_users}, deactivated={deactivated_users}."
            )
        )
