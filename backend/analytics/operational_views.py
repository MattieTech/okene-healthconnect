import csv
from datetime import timedelta
from django.db.models import F
from django.http import HttpResponse
from django.utils import timezone
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from appointments.models import Appointment
from authentication.models import UserRole
from consultations.models import Visit
from facilities.models import Facility
from immunisation.models import ImmunisationRecord
from maternal_health.models import ANCEpisode
from patients.models import Patient
from pharmacy.models import InventoryBatch
from recommendations.models import FollowUpTask
from referrals.models import Referral

ANALYTICS_ROLES = {
    UserRole.PHC_ADMIN,
    UserRole.LGA_SUPERVISOR,
    UserRole.SYSTEM_ADMIN,
    UserRole.CLINICIAN,
    UserRole.RECORDS_OFFICER,
}

PERIOD_DAYS = {
    "daily": 0,
    "weekly": 7,
    "monthly": 30,
    "quarterly": 90,
}


class OperationalAndNhmisReportView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user = request.user
        if user.role not in ANALYTICS_ROLES:
            return Response({"detail": "Role cannot access operational & NHMIS reports."}, status=status.HTTP_403_FORBIDDEN)

        period = str(request.query_params.get("period", "monthly")).lower().strip()
        if period not in PERIOD_DAYS:
            period = "monthly"

        today = timezone.localdate()
        start_date = today - timedelta(days=PERIOD_DAYS[period])
        is_lga = user.role in {UserRole.LGA_SUPERVISOR, UserRole.SYSTEM_ADMIN}

        if not is_lga and not user.facility_id:
            return Response({"detail": "Facility assignment required."}, status=status.HTTP_403_FORBIDDEN)

        def f_scope(qs, field="facility"):
            return qs if is_lga else qs.filter(**{f"{field}_id": user.facility_id})

        patients_reg = f_scope(Patient.objects.filter(created_at__date__gte=start_date), "primary_facility").count()
        apts_qs = f_scope(Appointment.objects.filter(scheduled_date__gte=start_date))
        apts_total = apts_qs.count()
        apts_completed = apts_qs.filter(status="completed").count()
        apts_missed = apts_qs.filter(status="missed").count()

        # Average waiting time (minutes) from checked_in_at -> consultation_started_at
        wait_minutes = []
        for apt in apts_qs.filter(checked_in_at__isnull=False, consultation_started_at__isnull=False)[:200]:
            delta = (apt.consultation_started_at - apt.checked_in_at).total_seconds() / 60.0
            if delta >= 0:
                wait_minutes.append(delta)
        avg_wait = round(sum(wait_minutes) / len(wait_minutes), 1) if wait_minutes else 0.0

        consultations_count = f_scope(Visit.objects.filter(created_at__date__gte=start_date)).count()
        anc_active = f_scope(ANCEpisode.objects.filter(status="active")).count()
        imm_admin = f_scope(
            ImmunisationRecord.objects.filter(status="administered", date_administered__gte=start_date),
            "facility",
        ).count()
        imm_overdue = f_scope(
            ImmunisationRecord.objects.filter(status="overdue"),
            "patient__primary_facility",
        ).count()

        referrals_issued = f_scope(Referral.objects.filter(referred_at__date__gte=start_date), "source_facility").count()
        counter_closed = f_scope(
            Referral.objects.filter(status="counter_referred", referred_at__date__gte=start_date),
            "source_facility",
        ).count()
        low_stock_count = f_scope(InventoryBatch.objects.filter(quantity_on_hand__lte=F("reorder_threshold"))).count()
        followups_done = f_scope(FollowUpTask.objects.filter(status="completed", due_date__gte=start_date)).count()
        followups_pending = f_scope(FollowUpTask.objects.filter(status__in=["pending", "in_progress"])).count()

        nhmis_rows = [
            {"indicator": "New Patient Registrations", "code": "NHMIS-01", "value": patients_reg},
            {"indicator": "Total Scheduled & Walk-In Appointments", "code": "NHMIS-02", "value": apts_total},
            {"indicator": "Completed Consultations", "code": "NHMIS-03", "value": consultations_count},
            {"indicator": "Missed Appointments", "code": "NHMIS-04", "value": apts_missed},
            {"indicator": "Average Patient Waiting Time (mins)", "code": "NHMIS-05", "value": avg_wait},
            {"indicator": "Active Antenatal (ANC) Enrolments", "code": "NHMIS-06", "value": anc_active},
            {"indicator": "NPI Vaccines Administered", "code": "NHMIS-07", "value": imm_admin},
            {"indicator": "Overdue Childhood Immunisations", "code": "NHMIS-08", "value": imm_overdue},
            {"indicator": "Electronic Referrals Issued", "code": "NHMIS-09", "value": referrals_issued},
            {"indicator": "Counter-Referrals Closed", "code": "NHMIS-10", "value": counter_closed},
            {"indicator": "Essential Medicine Low-Stock Batches", "code": "NHMIS-11", "value": low_stock_count},
            {"indicator": "CHW Follow-Ups Completed", "code": "NHMIS-12", "value": followups_done},
        ]

        if str(request.query_params.get("export", "")).lower() == "csv":
            response = HttpResponse(content_type="text/csv")
            response["Content-Disposition"] = f'attachment; filename="okene-nhmis-{period}-{today}.csv"'
            writer = csv.writer(response)
            writer.writerow(["NHMIS Code", "Indicator", "Period", "Start Date", "End Date", "Value"])
            for row in nhmis_rows:
                writer.writerow([row["code"], row["indicator"], period, str(start_date), str(today), row["value"]])
            return response

        facility_breakdown = []
        if is_lga:
            for fac in Facility.objects.filter(is_active=True).order_by("name"):
                facility_breakdown.append(
                    {
                        "facility_id": str(fac.id),
                        "facility_name": fac.name,
                        "ward": fac.ward,
                        "patients_count": Patient.objects.filter(primary_facility=fac, is_active=True).count(),
                        "appointments_period": Appointment.objects.filter(
                            facility=fac, scheduled_date__gte=start_date
                        ).count(),
                        "consultations_period": Visit.objects.filter(
                            facility=fac, created_at__date__gte=start_date
                        ).count(),
                        "low_stock_batches": InventoryBatch.objects.filter(
                            facility=fac, quantity_on_hand__lte=F("reorder_threshold")
                        ).count(),
                    }
                )

        return Response(
            {
                "period": period,
                "start_date": str(start_date),
                "end_date": str(today),
                "scope": "Okene LGA (All Participating Facilities)" if is_lga else user.facility.name,
                "summary": {
                    "patients_registered": patients_reg,
                    "appointments_total": apts_total,
                    "appointments_completed": apts_completed,
                    "appointments_missed": apts_missed,
                    "average_waiting_minutes": avg_wait,
                    "consultations_count": consultations_count,
                    "anc_active": anc_active,
                    "immunisations_administered": imm_admin,
                    "immunisations_overdue": imm_overdue,
                    "referrals_issued": referrals_issued,
                    "counter_referrals_closed": counter_closed,
                    "low_stock_batches": low_stock_count,
                    "followups_completed": followups_done,
                    "followups_pending": followups_pending,
                },
                "nhmis_rows": nhmis_rows,
                "facility_breakdown": facility_breakdown,
            }
        )
