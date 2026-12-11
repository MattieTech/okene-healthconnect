import uuid
from django.conf import settings
from django.db import models


class ANCEpisode(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    patient = models.ForeignKey("patients.Patient", on_delete=models.PROTECT, related_name="anc_episodes")
    facility = models.ForeignKey("facilities.Facility", on_delete=models.PROTECT, related_name="anc_episodes")
    registered_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL)
    gravida = models.PositiveSmallIntegerField(default=1)
    para = models.PositiveSmallIntegerField(default=0)
    lmp_date = models.DateField()
    edd_date = models.DateField()
    edd_calculation_method = models.CharField(
        max_length=24,
        choices=[("lmp_naegele", "Naegele's Rule (LMP)"), ("ultrasound", "Dating Ultrasound")],
        default="lmp_naegele",
    )
    previous_caesarean = models.BooleanField(default=False)
    obstetric_history_notes = models.TextField(blank=True, default="")
    risk_level = models.CharField(
        max_length=16,
        choices=[("low", "Low Risk"), ("moderate", "Moderate Risk"), ("high", "High Risk — Clinician Review")],
        default="low",
    )
    planned_delivery_facility = models.ForeignKey(
        "facilities.Facility", null=True, blank=True, on_delete=models.SET_NULL, related_name="planned_deliveries"
    )
    delivery_plan_notes = models.TextField(blank=True, default="")
    status = models.CharField(
        max_length=24,
        choices=[("active", "Active"), ("delivered", "Delivered"), ("referred", "Referred"), ("closed", "Closed")],
        default="active",
    )
    delivery_date = models.DateField(null=True, blank=True)
    delivery_mode = models.CharField(max_length=32, blank=True, default="")
    delivery_outcome = models.CharField(max_length=64, blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "anc_episodes"
        ordering = ["-created_at"]


class ANCVisit(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    anc_episode = models.ForeignKey(ANCEpisode, on_delete=models.PROTECT, related_name="anc_visits")
    visit = models.ForeignKey("consultations.Visit", null=True, blank=True, on_delete=models.SET_NULL)
    recorded_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT)
    contact_number = models.PositiveSmallIntegerField(default=1)
    visit_date = models.DateField()
    gestational_age_weeks = models.PositiveSmallIntegerField()
    systolic_bp = models.PositiveSmallIntegerField()
    diastolic_bp = models.PositiveSmallIntegerField()
    weight_kg = models.DecimalField(max_digits=5, decimal_places=2)
    fundal_height_cm = models.DecimalField(max_digits=4, decimal_places=1, null=True, blank=True)
    fetal_heart_rate = models.PositiveSmallIntegerField(null=True, blank=True)
    fetal_presentation = models.CharField(max_length=32, blank=True, default="")
    oedema_present = models.BooleanField(default=False)
    urine_protein = models.CharField(max_length=16, default="negative")
    urine_glucose = models.CharField(max_length=16, default="negative")
    haemoglobin_g_dl = models.DecimalField(max_digits=4, decimal_places=1, null=True, blank=True)
    iptp_sp_given = models.BooleanField(default=False)
    tt_vaccine_given = models.BooleanField(default=False)
    iron_folate_dispensed = models.BooleanField(default=True)
    health_education_topics = models.TextField(blank=True, default="")
    risk_flags = models.JSONField(default=list, blank=True)
    requires_clinician_review = models.BooleanField(default=False)
    next_appointment_date = models.DateField(null=True, blank=True)
    clinical_notes = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "anc_visits"
        ordering = ["-visit_date"]


class PostnatalVisit(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    anc_episode = models.ForeignKey(
        ANCEpisode, null=True, blank=True, on_delete=models.SET_NULL, related_name="postnatal_visits"
    )
    mother_patient = models.ForeignKey("patients.Patient", on_delete=models.PROTECT, related_name="maternal_pnc_visits")
    newborn_patient = models.ForeignKey(
        "patients.Patient", null=True, blank=True, on_delete=models.SET_NULL, related_name="newborn_pnc_visits"
    )
    recorded_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT)
    visit_timing = models.CharField(
        max_length=24,
        choices=[
            ("within_24h", "Within 24 Hours"),
            ("day_3", "Day 3"),
            ("day_7_to_14", "Days 7–14"),
            ("week_6", "6 Weeks Postpartum"),
        ],
    )
    visit_date = models.DateField()
    maternal_bp = models.CharField(max_length=16, blank=True, default="")
    maternal_temp_c = models.DecimalField(max_digits=4, decimal_places=1, null=True, blank=True)
    uterine_involution_normal = models.BooleanField(default=True)
    breastfeeding_counselled = models.BooleanField(default=True)
    newborn_cord_status = models.CharField(max_length=48, default="clean_and_dry")
    newborn_weight_kg = models.DecimalField(max_digits=4, decimal_places=2, null=True, blank=True)
    notes = models.TextField(blank=True, default="")
    next_visit_date = models.DateField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "postnatal_visits"


class FamilyPlanningRecord(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    patient = models.ForeignKey("patients.Patient", on_delete=models.PROTECT, related_name="family_planning_records")
    facility = models.ForeignKey("facilities.Facility", on_delete=models.PROTECT)
    recorded_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT)
    visit_date = models.DateField()
    counselling_provided = models.BooleanField(default=True)
    method_category = models.CharField(
        max_length=40,
        choices=[
            ("oral_pills", "Oral Contraceptive Pills"),
            ("injectable", "Injectable Contraceptive"),
            ("implant", "Subdermal Implant"),
            ("iud", "Intrauterine Device (IUD)"),
            ("barrier_condoms", "Barrier / Condoms"),
            ("natural_counselling", "Fertility Awareness Counselling"),
            ("none", "Counselling Only"),
        ],
    )
    acceptor_type = models.CharField(max_length=24, default="new")
    next_follow_up_date = models.DateField(null=True, blank=True)
    confidential_notes = models.TextField(blank=True, default="")
    sensitivity_level = models.CharField(max_length=16, default="restricted")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "family_planning_records"
