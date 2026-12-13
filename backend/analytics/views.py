from django.db.models import F
from django.utils import timezone
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from appointments.models import Appointment
from audit.models import AuditLog
from audit.services import verify_audit_chain
from authentication.models import User, UserRole
from community_health.models import CommunityOutreach, Household
from consultations.models import Visit
from facilities.models import Facility
from immunisation.models import ImmunisationRecord
from laboratory.models import LabRequest
from maternal_health.models import ANCEpisode
from patients.models import Patient
from pharmacy.models import InventoryBatch, Prescription
from recommendations.models import FollowUpTask, PreventiveAlert
from referrals.models import Referral


class WorkspaceOverviewAPIView(APIView):
    """
    GET /api/v1/analytics/workspace-overview/
    Returns 100% live database-queried metrics scoped strictly to the authenticated user's
    role and assigned Okene PHC facility (zero hardcoded statistics).
    """

    permission_classes = [IsAuthenticated]

    def get(self, request):
        user: User = request.user
        today = timezone.localdate()
        assigned_fac_ids = [f["id"] for f in user.get_assigned_facilities_list()]
        is_lga_scope = user.assignment_scope == "lga_wide" or user.has_any_role(
            {UserRole.SYSTEM_ADMIN, UserRole.LGA_SUPERVISOR}
        )

        def scope_by_facility(qs, field: str = "facility"):
            if is_lga_scope:
                return qs
            if assigned_fac_ids:
                return qs.filter(**{f"{field}_id__in": assigned_fac_ids})
            return qs.none()

        if user.role == UserRole.PATIENT:
            patient = getattr(user, "patient_record", None)
            if not patient:
                return Response(
                    {
                        "role": user.role,
                        "scope_label": "Personal Patient Portal",
                        "patient_card": None,
                        "metrics": [],
                    }
                )
            upcoming_apts = Appointment.objects.filter(
                patient=patient, status__in=["scheduled", "checked_in", "triaged"]
            ).count()
            visits_count = Visit.objects.filter(patient=patient).count()
            active_prescriptions = Prescription.objects.filter(patient=patient).count()
            immunisations_due = ImmunisationRecord.objects.filter(
                patient=patient, status__in=["scheduled", "overdue"]
            ).count()

            return Response(
                {
                    "role": user.role,
                    "scope_label": f"Primary PHC: {patient.primary_facility.name} ({patient.primary_facility.ward})",
                    "is_synthetic_demo": patient.is_synthetic_demo,
                    "patient_card": {
                        "patient_number": patient.patient_number,
                        "qr_token": str(patient.qr_token),
                        "full_name": patient.full_name,
                        "ward": patient.ward or patient.primary_facility.ward,
                        "blood_group": patient.blood_group,
                        "genotype": patient.genotype,
                        "preferred_language": patient.preferred_language,
                    },
                    "metrics": [
                        {"label": "Active Appointments", "value": upcoming_apts, "hint": "Scheduled or checked-in visits", "href": "/patient/appointments"},
                        {"label": "Recorded PHC Visits", "value": visits_count, "hint": "Longitudinal clinical encounters", "href": "/patient/records"},
                        {"label": "Prescriptions Logged", "value": active_prescriptions, "hint": "Electronic medication orders", "href": "/patient/records"},
                        {"label": "Vaccines Scheduled / Due", "value": immunisations_due, "hint": "National NPI schedule items", "href": "/patient/records"},
                    ],
                }
            )

        scope_name = user.get_assignment_label()

        patients_qs = (
            Patient.objects.filter(is_active=True)
            if is_lga_scope
            else (
                Patient.objects.filter(is_active=True, primary_facility_id__in=assigned_fac_ids)
                if assigned_fac_ids
                else Patient.objects.none()
            )
        )

        apts_today_qs = scope_by_facility(Appointment.objects.filter(scheduled_date=today))
        waiting_queue_count = apts_today_qs.filter(status__in=["checked_in", "triaged"]).count()
        active_anc_count = scope_by_facility(ANCEpisode.objects.filter(status="active")).count()
        overdue_vaccines_count = (
            ImmunisationRecord.objects.filter(status="overdue").count()
            if is_lga_scope
            else ImmunisationRecord.objects.filter(
                status="overdue", patient__primary_facility_id__in=assigned_fac_ids
            ).count()
            if assigned_fac_ids
            else 0
        )
        pending_rx_count = scope_by_facility(
            Prescription.objects.filter(status__in=["pending", "partially_dispensed"])
        ).count()
        low_stock_batches_count = scope_by_facility(
            InventoryBatch.objects.filter(quantity_on_hand__lte=F("reorder_threshold"))
        ).count()
        pending_labs_count = scope_by_facility(
            LabRequest.objects.filter(status__in=["requested", "sample_collected", "in_progress"])
        ).count()
        active_referrals_count = scope_by_facility(
            Referral.objects.filter(status__in=["issued", "acknowledged"]), field="source_facility"
        ).count()
        open_alerts_count = scope_by_facility(PreventiveAlert.objects.filter(status="open")).count()
        open_followups_count = scope_by_facility(
            FollowUpTask.objects.filter(status__in=["pending", "in_progress"])
        ).count()
        households_count = scope_by_facility(Household.objects.all()).count()
        outreaches_count = scope_by_facility(CommunityOutreach.objects.all()).count()

        role_metrics_map = {
            UserRole.SYSTEM_ADMIN: [
                {"label": "Active Okene Facilities", "value": Facility.objects.filter(is_active=True).count(), "hint": "PHCs & Reference Hospital", "href": "/centres"},
                {"label": "Authorised Staff & Supervisors", "value": User.objects.exclude(role=UserRole.PATIENT).filter(is_active=True).count(), "hint": "Across 9 non-patient RBAC roles", "href": "/staff-accounts?status=active"},
                {"label": "Registered Patients (LGA)", "value": patients_qs.count(), "hint": "Unified OKN-PHC records", "href": "/patients"},
                {"label": "Tamper-Evident Audit Events", "value": AuditLog.objects.count(), "hint": "SHA-256 hash-chained ledger", "href": "/audit-logs"},
            ],
            UserRole.PHC_ADMIN: [
                {"label": "Registered Facility Patients", "value": patients_qs.count(), "hint": "Primary facility registry", "href": "/patients"},
                {"label": "Patients in Queue Today", "value": waiting_queue_count, "hint": "Checked-in & awaiting consultation", "href": "/appointments"},
                {"label": "Low-Stock Drug Batches", "value": low_stock_batches_count, "hint": "At or below reorder threshold", "href": "/pharmacy"},
                {"label": "Open Preventive Alerts", "value": open_alerts_count, "hint": "Rule-based follow-up flags", "href": "/analytics?tab=ai"},
            ],
            UserRole.CLINICIAN: [
                {"label": "Waiting Triage Queue", "value": waiting_queue_count, "hint": "Patients checked in today", "href": "/appointments"},
                {"label": "Open Preventive Risk Flags", "value": open_alerts_count, "hint": "Requires clinical review", "href": "/analytics?tab=ai"},
                {"label": "Pending Lab Requests", "value": pending_labs_count, "hint": "Awaiting diagnostic results", "href": "/laboratory"},
                {"label": "Active Outbound Referrals", "value": active_referrals_count, "hint": "Issued to Reference Hospital", "href": "/referrals"},
            ],
            UserRole.NURSE_MIDWIFE: [
                {"label": "Active ANC Pregnancies", "value": active_anc_count, "hint": "Enrolled maternal episodes", "href": "/maternal"},
                {"label": "Overdue Child Vaccines", "value": overdue_vaccines_count, "hint": "NPI defaulter tracking flags", "href": "/child-health"},
                {"label": "Triage Queue Today", "value": waiting_queue_count, "hint": "Awaiting vitals or consultation", "href": "/appointments"},
                {"label": "Maternal & Child Alerts", "value": open_alerts_count, "hint": "Threshold-triggered reviews", "href": "/analytics?tab=ai"},
            ],
            UserRole.CHW: [
                {"label": "Registered Households", "value": households_count, "hint": f"Assigned ward: {user.assigned_ward or 'Okene'}", "href": "/community"},
                {"label": "Pending Follow-Up Tasks", "value": open_followups_count, "hint": "Defaulters & missed ANC visits", "href": "/analytics?tab=followups"},
                {"label": "Overdue Immunisations", "value": overdue_vaccines_count, "hint": "Children requiring home outreach", "href": "/child-health"},
                {"label": "Community Outreaches", "value": outreaches_count, "hint": "Scheduled & completed sessions", "href": "/community"},
            ],
            UserRole.PHARMACIST: [
                {"label": "Pending Prescriptions", "value": pending_rx_count, "hint": "Awaiting FEFO dispensing", "href": "/pharmacy"},
                {"label": "Low-Stock Batches", "value": low_stock_batches_count, "hint": "Reorder threshold alerts", "href": "/pharmacy"},
                {"label": "Active Facility Batches", "value": scope_by_facility(InventoryBatch.objects.all()).count(), "hint": "Tracked by batch & expiry", "href": "/pharmacy"},
                {"label": "Today's Appointments", "value": apts_today_qs.count(), "hint": "Expected facility demand", "href": "/appointments"},
            ],
            UserRole.LAB_PERSONNEL: [
                {"label": "Pending Lab Requests", "value": pending_labs_count, "hint": "Requested / sample collected", "href": "/laboratory"},
                {"label": "Completed Facility Tests", "value": scope_by_facility(LabRequest.objects.filter(status="completed")).count(), "hint": "Verified diagnostic results", "href": "/laboratory"},
                {"label": "External Lab Referrals", "value": scope_by_facility(LabRequest.objects.filter(status="referred_external")).count(), "hint": "Referred outside PHC capacity", "href": "/laboratory"},
                {"label": "Patients in Clinic Today", "value": apts_today_qs.count(), "hint": "Active facility attendance", "href": "/appointments"},
            ],
            UserRole.RECORDS_OFFICER: [
                {"label": "Registered Facility Patients", "value": patients_qs.count(), "hint": "Issued OKN-PHC numbers", "href": "/patients"},
                {"label": "Today's Bookings", "value": apts_today_qs.count(), "hint": "Scheduled & walk-in visits", "href": "/appointments"},
                {"label": "Checked-In Queue", "value": waiting_queue_count, "hint": "Active waiting room tokens", "href": "/appointments"},
                {"label": "Missed Appointments", "value": scope_by_facility(Appointment.objects.filter(status="missed")).count(), "hint": "Flagged for follow-up", "href": "/appointments"},
            ],
            UserRole.LGA_SUPERVISOR: [
                {"label": "Participating Facilities", "value": Facility.objects.filter(is_active=True, is_referral_destination=False).count(), "hint": "Okene LGA PHCs", "href": "/centres"},
                {"label": "Total Registered Patients", "value": patients_qs.count(), "hint": "Aggregated LGA EHR count", "href": "/analytics"},
                {"label": "Active ANC Enrolments", "value": active_anc_count, "hint": "LGA maternal care coverage", "href": "/analytics"},
                {"label": "Low-Stock Alerts (LGA)", "value": low_stock_batches_count, "hint": "Essential drug monitoring", "href": "/analytics?tab=stock"},
            ],
        }

        audit_integrity = (
            verify_audit_chain(limit=250)
            if user.has_any_role({UserRole.SYSTEM_ADMIN, UserRole.PHC_ADMIN})
            else None
        )

        # Combine primary role metrics with distinct metrics from any secondary roles
        combined_metrics: list[dict] = []
        seen_labels: set[str] = set()
        for r in user.all_roles:
            for m in role_metrics_map.get(r, []):
                if m["label"] not in seen_labels:
                    seen_labels.add(m["label"])
                    combined_metrics.append(m)

        return Response(
            {
                "role": user.role,
                "all_roles": user.all_roles,
                "scope_label": scope_name,
                "assigned_facilities": user.get_assigned_facilities_list(),
                "assignment_scope": user.assignment_scope,
                "has_synthetic_demo_data": Patient.objects.filter(is_synthetic_demo=True).exists(),
                "metrics": combined_metrics,
                "audit_integrity": audit_integrity,
            }
        )
