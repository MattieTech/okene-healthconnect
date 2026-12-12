import uuid
from django.conf import settings
from django.db import models


class Referral(models.Model):
    URGENCY_CHOICES = [
        ("emergency", "Emergency — Immediate Transfer"),
        ("urgent", "Urgent — Within 24 Hours"),
        ("routine", "Routine Specialist Evaluation"),
    ]
    STATUS_CHOICES = [
        ("draft", "Draft"),
        ("issued", "Submitted — Awaiting Receiving Facility"),
        ("acknowledged", "Acknowledged by Receiving Facility"),
        ("accepted", "Accepted by Receiving Facility"),
        ("rejected", "Rejected by Receiving Facility"),
        ("patient_attended", "Patient Attended Receiving Facility"),
        ("treatment_completed", "Treatment Completed"),
        ("completed", "Counter-Referral Submitted"),
        ("did_not_attend", "Did Not Attend — Follow-Up Required"),
        ("closed", "Closed"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    referral_number = models.CharField(max_length=28, unique=True)
    patient = models.ForeignKey("patients.Patient", on_delete=models.PROTECT, related_name="referrals")
    visit = models.ForeignKey("consultations.Visit", null=True, blank=True, on_delete=models.SET_NULL)
    source_facility = models.ForeignKey(
        "facilities.Facility", on_delete=models.PROTECT, related_name="outbound_referrals"
    )
    destination_facility = models.ForeignKey(
        "facilities.Facility", on_delete=models.PROTECT, related_name="inbound_referrals"
    )
    referred_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT)
    urgency = models.CharField(max_length=16, choices=URGENCY_CHOICES, default="urgent")
    reason_for_referral = models.TextField()
    provisional_diagnosis = models.CharField(max_length=200)
    clinical_summary = models.TextField()
    pre_referral_treatment = models.TextField(blank=True, default="")
    status = models.CharField(max_length=24, choices=STATUS_CHOICES, default="issued", db_index=True)
    rejection_reason = models.TextField(blank=True, default="")
    referred_at = models.DateTimeField(auto_now_add=True)
    accepted_at = models.DateTimeField(null=True, blank=True)
    attended_at = models.DateTimeField(null=True, blank=True)
    closed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "referrals"
        ordering = ["-referred_at"]


class CounterReferral(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    referral = models.OneToOneField(Referral, on_delete=models.PROTECT, related_name="counter_referral")
    recorded_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL)
    receiving_clinician_name = models.CharField(max_length=140)
    final_diagnosis = models.CharField(max_length=200)
    treatment_provided = models.TextField()
    phc_follow_up_plan = models.TextField()
    outcome_status = models.CharField(max_length=40, default="stabilised_for_phc_followup")
    recorded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "counter_referrals"
