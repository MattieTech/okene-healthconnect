"""
Seeds realistic, clearly-labelled [SYNTHETIC DEMO] data for Okene LGA Primary Healthcare Centres,
all 10 HOD RBAC roles, Nigerian NPI vaccine schedules, essential medicines, recommendation rules,
and validated English/Ebira health education content.
"""
from datetime import date, time, timedelta
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from appointments.models import Appointment
from audit.services import record_audit_event
from authentication.models import User, UserRole
from community_health.models import CommunityOutreach, Household
from consultations.models import Diagnosis, Visit, VitalSign
from facilities.models import Facility, FacilityTier, ServiceCatalogue, ServiceCategory
from immunisation.models import ImmunisationRecord, VaccineSchedule
from laboratory.models import LabRequest
from maternal_health.models import ANCEpisode, ANCVisit
from notifications.models import HealthEducationArticle
from patients.models import Allergy, MedicalHistory, Patient, PatientConsent, PatientContact
from pharmacy.models import Drug, InventoryBatch, Prescription, PrescriptionItem, Supplier
from recommendations.models import FollowUpTask, PreventiveAlert, RecommendationRule
from referrals.models import Referral

DEMO_PASSWORD = "OkeneHealth2026!"


class Command(BaseCommand):
    help = "Seeds Okene LGA facilities, reference catalogues, 10 RBAC accounts, and [SYNTHETIC DEMO] clinical records."

    @transaction.atomic
    def handle(self, *args, **options):
        today = timezone.localdate()

        # 1. Okene LGA Facilities (HOD Section 2.2, pages 3–4)
        facilities_spec = [
            {
                "code": "OKN-AGASSA-PHC",
                "name": "Agassa Primary Health Centre",
                "ward": "Okene Eba / Agassa",
                "facility_tier": FacilityTier.PHC,
                "address": "Agassa Community Road, Okene Eba Ward, Okene LGA, Kogi State",
                "phone": "+2348030001101",
                "operating_hours": "Mon–Sun: 24 Hours (Outpatient & Maternity)",
                "has_laboratory": True,
                "has_delivery_services": True,
                "has_pharmacy": True,
                "has_immunisation": True,
                "has_telehealth": True,
                "has_hiv_tb_services": True,
                "is_referral_destination": False,
            },
            {
                "code": "OKN-IDOMA-MCH",
                "name": "Idoma Maternal and Child Health Clinic",
                "ward": "Obehira-Uvete",
                "facility_tier": FacilityTier.MCH_CLINIC,
                "address": "Obehira-Uvete Ward, Okene LGA, Kogi State",
                "phone": "+2348030001102",
                "operating_hours": "Mon–Sat: 8:00 AM – 6:00 PM (24h Maternity On-Call)",
                "has_laboratory": False,
                "has_delivery_services": True,
                "has_pharmacy": True,
                "has_immunisation": True,
                "has_telehealth": True,
                "has_hiv_tb_services": False,
                "is_referral_destination": False,
            },
            {
                "code": "OKN-BARIKI-HP",
                "name": "Bariki Health Post / Centre",
                "ward": "Bariki",
                "facility_tier": FacilityTier.HEALTH_POST,
                "address": "Bariki Ward, Okene LGA, Kogi State",
                "phone": "+2348030001103",
                "operating_hours": "Mon–Sat: 8:00 AM – 4:30 PM",
                "has_laboratory": False,
                "has_delivery_services": False,
                "has_pharmacy": True,
                "has_immunisation": True,
                "has_telehealth": True,
                "has_hiv_tb_services": False,
                "is_referral_destination": False,
            },
            {
                "code": "OKN-UPOGORO-PHC",
                "name": "Upogoro Primary Health Centre",
                "ward": "Upogoro Odenku",
                "facility_tier": FacilityTier.PHC,
                "address": "Upogoro Odenku Ward, Okene LGA, Kogi State",
                "phone": "+2348030001104",
                "operating_hours": "Mon–Sat: 8:00 AM – 6:00 PM",
                "has_laboratory": True,
                "has_delivery_services": True,
                "has_pharmacy": True,
                "has_immunisation": True,
                "has_telehealth": True,
                "has_hiv_tb_services": False,
                "is_referral_destination": False,
            },
            {
                "code": "OKN-OKENGWE-PHC",
                "name": "Okengwe Primary Health Centre",
                "ward": "Abuga Ozuja / Okengwe",
                "facility_tier": FacilityTier.PHC,
                "address": "Abuga Ozuja, Okengwe District, Okene LGA, Kogi State",
                "phone": "+2348030001105",
                "operating_hours": "Mon–Sun: 24 Hours",
                "has_laboratory": True,
                "has_delivery_services": True,
                "has_pharmacy": True,
                "has_immunisation": True,
                "has_telehealth": True,
                "has_hiv_tb_services": True,
                "is_referral_destination": False,
            },
            {
                "code": "OKN-REF-HOSP",
                "name": "Reference Hospital, Okene",
                "ward": "Okene Central",
                "facility_tier": FacilityTier.REFERRAL_HOSPITAL,
                "address": "Okene Central, Okene LGA, Kogi State",
                "phone": "+2348030001199",
                "operating_hours": "24/7 Secondary & Tertiary Emergency Referral Centre",
                "has_laboratory": True,
                "has_delivery_services": True,
                "has_pharmacy": True,
                "has_immunisation": True,
                "has_telehealth": True,
                "has_hiv_tb_services": True,
                "is_referral_destination": True,
            },
        ]

        facilities_by_code: dict[str, Facility] = {}
        for spec in facilities_spec:
            fac, _ = Facility.objects.update_or_create(code=spec["code"], defaults=spec)
            facilities_by_code[fac.code] = fac

        agassa = facilities_by_code["OKN-AGASSA-PHC"]
        idoma = facilities_by_code["OKN-IDOMA-MCH"]
        ref_hosp = facilities_by_code["OKN-REF-HOSP"]

        # 2. Standardized PHC Service Catalogue
        services_spec = [
            ("SRV-GOPD", "General Outpatient Consultation", ServiceCategory.OUTPATIENT, "GOPD", 20, ""),
            ("SRV-ANC", "Antenatal Care (ANC) Clinic", ServiceCategory.ANC, "ANC", 25, ""),
            ("SRV-PNC", "Postnatal Maternal & Newborn Check", ServiceCategory.PNC, "PNC", 20, ""),
            ("SRV-IMM", "Child Growth & NPI Immunisation", ServiceCategory.IMMUNISATION, "IMM", 15, "has_immunisation"),
            ("SRV-FP", "Family Planning & Counselling", ServiceCategory.FAMILY_PLANNING, "FP", 20, ""),
            ("SRV-NCD", "Hypertension & Diabetes Follow-Up", ServiceCategory.CHRONIC_CARE, "NCD", 20, ""),
            ("SRV-LAB", "Basic Diagnostic Laboratory", ServiceCategory.LABORATORY, "LAB", 30, "has_laboratory"),
            ("SRV-TELE", "Scheduled Remote Follow-Up", ServiceCategory.TELEHEALTH, "TELE", 15, "has_telehealth"),
        ]
        services_by_code: dict[str, ServiceCatalogue] = {}
        for code, name, cat, prefix, mins, req_cap in services_spec:
            srv, _ = ServiceCatalogue.objects.update_or_create(
                code=code,
                defaults={
                    "name": name,
                    "category": cat,
                    "queue_prefix": prefix,
                    "default_duration_mins": mins,
                    "requires_capability": req_cap,
                },
            )
            services_by_code[code] = srv

        # 3. Nigerian NPI National Vaccination Schedule
        vaccines_spec = [
            ("BCG-1", "BCG (Tuberculosis)", 1, 0, "At Birth", "Intradermal", "Tuberculosis"),
            ("OPV-0", "Oral Polio Vaccine (OPV 0)", 0, 0, "At Birth", "Oral", "Poliomyelitis"),
            ("HEPB-0", "Hepatitis B Birth Dose", 1, 0, "At Birth", "Intramuscular", "Hepatitis B"),
            ("PENTA-1", "Pentavalent (DPT-HepB-Hib) 1", 1, 6, "6 Weeks", "Intramuscular", "Diphtheria, Tetanus, Pertussis, HepB, Hib"),
            ("PCV-1", "Pneumococcal Conjugate (PCV 1)", 1, 6, "6 Weeks", "Intramuscular", "Pneumonia & Meningitis"),
            ("OPV-1", "Oral Polio Vaccine (OPV 1)", 1, 6, "6 Weeks", "Oral", "Poliomyelitis"),
            ("PENTA-2", "Pentavalent (DPT-HepB-Hib) 2", 2, 10, "10 Weeks", "Intramuscular", "Diphtheria, Tetanus, Pertussis, HepB, Hib"),
            ("PENTA-3", "Pentavalent (DPT-HepB-Hib) 3", 3, 14, "14 Weeks", "Intramuscular", "Diphtheria, Tetanus, Pertussis, HepB, Hib"),
            ("MEASLES-1", "Measles & Rubella Dose 1", 1, 39, "9 Months", "Subcutaneous", "Measles"),
            ("YF-1", "Yellow Fever Vaccine", 1, 39, "9 Months", "Subcutaneous", "Yellow Fever"),
        ]
        vaccines_by_code: dict[str, VaccineSchedule] = {}
        for v_code, v_name, dose, weeks, label, route, target in vaccines_spec:
            vs, _ = VaccineSchedule.objects.update_or_create(
                vaccine_code=v_code,
                defaults={
                    "vaccine_name": v_name,
                    "dose_number": dose,
                    "recommended_age_weeks": weeks,
                    "milestone_label": label,
                    "route_of_administration": route,
                    "target_disease": target,
                },
            )
            vaccines_by_code[v_code] = vs

        # 4. Clinician-Approved Rule-Based Preventive Recommendation Rules (HOD Section 5.1)
        rules_spec = [
            (
                "RULE_ANC_ELEVATED_BP",
                "Elevated Maternal Blood Pressure / Pre-Eclampsia Risk Screening Flag",
                "maternal_anc",
                "critical",
                {"systolic_min": 140, "diastolic_min": 90},
                "Maternal blood pressure meets or exceeds 140/90 mmHg. Prompt Medical Officer review and urinalysis check recommended (not an autonomous diagnosis).",
            ),
            (
                "RULE_IMMUNISATION_DEFAULTER",
                "Overdue Childhood NPI Vaccination Follow-Up",
                "child_immunisation",
                "high",
                {"grace_days": 7},
                "Scheduled childhood vaccination is overdue. Notify caregiver and assign ward Community Health Worker home follow-up task.",
            ),
            (
                "RULE_CHRONIC_HTN_UNCONTROLLED",
                "Persistent Elevated Blood Pressure in Hypertension Registry",
                "chronic_ncd",
                "high",
                {"systolic_min": 140, "diastolic_min": 90},
                "Chronic hypertension patient recorded elevated BP reading. Schedule clinician medication adherence and dosage review.",
            ),
            (
                "RULE_MISSED_APPOINTMENTS_2PLUS",
                "Repeated Missed PHC Appointments (>= 2)",
                "appointment_followup",
                "moderate",
                {"missed_threshold": 2},
                "Patient has missed two or more scheduled visits. Initiate follow-up contact to support continuity of care.",
            ),
            (
                "RULE_DRUG_LOW_STOCK",
                "Essential Medicine Reorder Threshold Reached",
                "inventory",
                "high",
                {"days_to_stockout_warning": 14},
                "Available batch quantity is at or below configured reorder threshold. Review consumption rate and initiate restock request.",
            ),
        ]
        rules_by_code: dict[str, RecommendationRule] = {}
        for code, name, cat, sev, cfg, tmpl in rules_spec:
            rule, _ = RecommendationRule.objects.update_or_create(
                code=code,
                defaults={
                    "name": name,
                    "category": cat,
                    "severity": sev,
                    "threshold_config": cfg,
                    "recommendation_template": tmpl,
                },
            )
            rules_by_code[code] = rule

        # 5. All 10 Official HOD RBAC Demo Accounts
        demo_users_spec = [
            ("sysadmin@demo.okenehealth.ng", "+2348031000001", "Suleiman", "Ohize", UserRole.SYSTEM_ADMIN, None, "", True),
            ("phcadmin@demo.okenehealth.ng", "+2348031000002", "Halima", "Momoh", UserRole.PHC_ADMIN, agassa, "Okene Eba / Agassa", False),
            ("doctor@demo.okenehealth.ng", "+2348031000003", "Ibrahim", "Adavano", UserRole.CLINICIAN, agassa, "Okene Eba / Agassa", True),
            ("nurse@demo.okenehealth.ng", "+2348031000004", "Zainab", "Ochu", UserRole.NURSE_MIDWIFE, agassa, "Okene Eba / Agassa", True),
            ("chw@demo.okenehealth.ng", "+2348031000005", "Audu", "Onimisi", UserRole.CHW, agassa, "Okene Eba / Agassa", False),
            ("pharmacist@demo.okenehealth.ng", "+2348031000006", "Rukayat", "Salihu", UserRole.PHARMACIST, agassa, "Okene Eba / Agassa", False),
            ("lab@demo.okenehealth.ng", "+2348031000007", "Moses", "Itopa", UserRole.LAB_PERSONNEL, agassa, "Okene Eba / Agassa", False),
            ("records@demo.okenehealth.ng", "+2348031000008", "Fatima", "Ozigi", UserRole.RECORDS_OFFICER, agassa, "Okene Eba / Agassa", False),
            ("supervisor@demo.okenehealth.ng", "+2348031000009", "Yakubu", "Sani", UserRole.LGA_SUPERVISOR, None, "Okene LGA", False),
            ("patient@demo.okenehealth.ng", "+2348031000010", "Amina", "Bello", UserRole.PATIENT, None, "Okene Eba / Agassa", False),
        ]

        users_by_role: dict[str, User] = {}
        for email, phone, first, last, role, fac, ward, sensitive in demo_users_spec:
            user = User.objects.filter(email=email).first()
            if not user:
                user = User.objects.create_user(
                    email=email,
                    phone=phone,
                    password=DEMO_PASSWORD,
                    first_name=first,
                    last_name=last,
                    role=role,
                    facility=fac,
                    assigned_ward=ward if role != UserRole.PATIENT else "",
                    preferred_ward=ward if role == UserRole.PATIENT else "",
                    can_access_sensitive_clinical=sensitive,
                    onboarding_completed=True,
                    is_staff=(role == UserRole.SYSTEM_ADMIN),
                    is_superuser=(role == UserRole.SYSTEM_ADMIN),
                )
            else:
                user.role = role
                user.facility = fac
                user.can_access_sensitive_clinical = sensitive
                user.onboarding_completed = True
                user.set_password(DEMO_PASSWORD)
                user.save()
            users_by_role[role] = user

        # 6. Essential Drugs, Supplier & Inventory Batches (with 1 low-stock alert batch)
        supplier, _ = Supplier.objects.get_or_create(
            name="Kogi State Essential Medicines & BHCPF Store",
            defaults={
                "supplier_type": "bhcpf_programme",
                "contact_person": "Supply Chain Desk (Lokoja / Okene Zonal Store)",
                "phone": "+2348030002200",
            },
        )
        drugs_spec = [
            ("DRG-AL-20120", "Artemether / Lumefantrine", "antimalarial", "Tablet", "20mg/120mg", "pack", 40),
            ("DRG-AMOX-500", "Amoxicillin", "antibiotic", "Capsule", "500mg", "capsule", 200),
            ("DRG-AML-5", "Amlodipine", "antihypertensive", "Tablet", "5mg", "tablet", 150),
            ("DRG-FEFOL", "Ferrous Sulphate + Folic Acid", "maternal_supplement", "Tablet", "200mg/0.4mg", "tablet", 300),
            ("DRG-ORS-ZINC", "Oral Rehydration Salts + Zinc Co-Pack", "ors_zinc", "Sachet/Tablet", "Standard", "pack", 60),
        ]
        drugs_by_code: dict[str, Drug] = {}
        for code, gname, cat, form, strength, unit, reorder in drugs_spec:
            d, _ = Drug.objects.update_or_create(
                code=code,
                defaults={
                    "generic_name": gname,
                    "category": cat,
                    "dosage_form": form,
                    "strength": strength,
                    "unit": unit,
                    "default_reorder_level": reorder,
                },
            )
            drugs_by_code[code] = d

        batches_spec = [
            (drugs_by_code["DRG-AL-20120"], "BATCH-AL-26A", 120, 22, 40, today + timedelta(days=240)),
            (drugs_by_code["DRG-FEFOL"], "BATCH-FE-26B", 600, 480, 200, today + timedelta(days=365)),
            (drugs_by_code["DRG-AML-5"], "BATCH-AML-26C", 300, 240, 100, today + timedelta(days=300)),
        ]
        for drug, bnum, q_rec, q_hand, r_thresh, exp in batches_spec:
            InventoryBatch.objects.update_or_create(
                facility=agassa,
                drug=drug,
                batch_number=bnum,
                defaults={
                    "supplier": supplier,
                    "quantity_received": q_rec,
                    "quantity_on_hand": q_hand,
                    "reorder_threshold": r_thresh,
                    "expiry_date": exp,
                    "received_date": today - timedelta(days=20),
                    "received_by": users_by_role[UserRole.PHARMACIST],
                },
            )

        # 7. Synthetic Okene Community Households, Patients & Clinical Longitudinal Records
        household, _ = Household.objects.get_or_create(
            household_code="OKN-HH-AGASSA-001",
            defaults={
                "facility": agassa,
                "registered_by": users_by_role[UserRole.CHW],
                "ward": "Okene Eba / Agassa",
                "community": "Agassa Central",
                "head_of_household_name": "Mallam Bello Ozovehe [SYNTHETIC DEMO]",
                "phone": "+2348031000010",
                "address_landmark": "Near Agassa Community Square [SYNTHETIC DEMO]",
                "has_treated_mosquito_nets": True,
                "water_source": "Community Borehole",
                "sanitation_type": "Ventilated Improved Pit",
                "is_synthetic_demo": True,
            },
        )

        amina_user = users_by_role[UserRole.PATIENT]
        amina_patient = Patient.objects.filter(portal_user=amina_user).first()
        if not amina_patient:
            amina_patient = Patient.objects.create(
                portal_user=amina_user,
                primary_facility=agassa,
                household=household,
                registered_by=users_by_role[UserRole.RECORDS_OFFICER],
                first_name="Amina",
                last_name="Bello",
                date_of_birth=date(1997, 5, 14),
                sex="female",
                phone=amina_user.phone or "+2348031000010",
                email=amina_user.email or "",
                ward="Okene Eba / Agassa",
                community="Agassa Central",
                address="House 4, Agassa Central [SYNTHETIC DEMO]",
                blood_group="O+",
                genotype="AA",
                preferred_language="ebira",
                is_synthetic_demo=True,
            )
            PatientConsent.objects.create(
                patient=amina_patient,
                consent_type="clinical_record_storage",
                granted=True,
                recorded_by=users_by_role[UserRole.RECORDS_OFFICER],
                notes="[SYNTHETIC DEMO] NDPA 2023 demo consent.",
            )
            Allergy.objects.create(
                patient=amina_patient,
                allergen="Penicillin",
                category="drug",
                severity="severe",
                reaction="Generalised urticaria and facial swelling",
                recorded_by=users_by_role[UserRole.CLINICIAN],
            )

        baby_patient = Patient.objects.filter(first_name=" Zainab-Junior", household=household).first()
        if not Patient.objects.filter(first_name="Ohiani", last_name="Bello", household=household).exists():
            baby_patient = Patient.objects.create(
                primary_facility=agassa,
                household=household,
                registered_by=users_by_role[UserRole.NURSE_MIDWIFE],
                first_name="Ohiani",
                last_name="Bello",
                date_of_birth=today - timedelta(weeks=12),
                sex="male",
                ward="Okene Eba / Agassa",
                community="Agassa Central",
                address="House 4, Agassa Central [SYNTHETIC DEMO]",
                is_synthetic_demo=True,
            )
            PatientContact.objects.create(
                patient=baby_patient,
                caregiver_user=amina_user,
                contact_type="caregiver",
                full_name="Amina Bello",
                relationship="Mother",
                phone=amina_user.phone or "+2348031000010",
            )
            ImmunisationRecord.objects.create(
                patient=baby_patient,
                vaccine_schedule=vaccines_by_code["BCG-1"],
                facility=agassa,
                administered_by=users_by_role[UserRole.NURSE_MIDWIFE],
                due_date=baby_patient.date_of_birth,
                date_administered=baby_patient.date_of_birth + timedelta(days=1),
                batch_number_text="BCG-NPI-2601",
                status="administered",
            )
            ImmunisationRecord.objects.create(
                patient=baby_patient,
                vaccine_schedule=vaccines_by_code["PENTA-2"],
                facility=agassa,
                due_date=today - timedelta(days=10),
                status="overdue",
                notes="[SYNTHETIC DEMO] Missed 10-week Pentavalent dose — flagged for CHW follow-up.",
            )

        htn_patient, created_htn = Patient.objects.get_or_create(
            first_name="Momohjimoh",
            last_name="Ademu",
            date_of_birth=date(1968, 9, 3),
            defaults={
                "primary_facility": agassa,
                "registered_by": users_by_role[UserRole.RECORDS_OFFICER],
                "sex": "male",
                "phone": "+2348031000091",
                "ward": "Okene Eba / Agassa",
                "address": "Agassa Market Road [SYNTHETIC DEMO]",
                "blood_group": "B+",
                "genotype": "AS",
                "is_synthetic_demo": True,
            },
        )
        if created_htn:
            MedicalHistory.objects.create(
                patient=htn_patient,
                condition_name="Essential Hypertension",
                category="chronic",
                status="active",
                recorded_by=users_by_role[UserRole.CLINICIAN],
            )

        # 8. Seed ANC Episode + High-BP Risk Alert + Today's Queue + Prescription + Lab + Referral
        if not ANCEpisode.objects.filter(patient=amina_patient).exists():
            lmp = today - timedelta(weeks=26)
            anc_ep = ANCEpisode.objects.create(
                patient=amina_patient,
                facility=agassa,
                registered_by=users_by_role[UserRole.NURSE_MIDWIFE],
                gravida=2,
                para=1,
                lmp_date=lmp,
                edd_date=lmp + timedelta(days=280),
                risk_level="high",
                planned_delivery_facility=idoma,
                status="active",
            )
            ANCVisit.objects.create(
                anc_episode=anc_ep,
                recorded_by=users_by_role[UserRole.NURSE_MIDWIFE],
                contact_number=3,
                visit_date=today - timedelta(days=2),
                gestational_age_weeks=26,
                systolic_bp=146,
                diastolic_bp=94,
                weight_kg=68.5,
                fundal_height_cm=26.0,
                fetal_heart_rate=144,
                urine_protein="+",
                haemoglobin_g_dl=10.4,
                risk_flags=["BP >= 140/90 mmHg", "Trace/1+ Proteinuria — Clinician review required"],
                requires_clinician_review=True,
                next_appointment_date=today + timedelta(days=5),
            )
            alert = PreventiveAlert.objects.create(
                patient=amina_patient,
                facility=agassa,
                rule=rules_by_code["RULE_ANC_ELEVATED_BP"],
                severity="critical",
                title="[SYNTHETIC DEMO] Elevated ANC Blood Pressure (146/94 mmHg)",
                trigger_evidence="ANC Contact #3 recorded BP 146/94 mmHg with +1 urine protein at 26 weeks gestation.",
                recommended_action=rules_by_code["RULE_ANC_ELEVATED_BP"].recommendation_template,
                status="open",
            )
            FollowUpTask.objects.create(
                patient=amina_patient,
                facility=agassa,
                preventive_alert=alert,
                assigned_to=users_by_role[UserRole.CHW],
                task_type="missed_anc",
                priority="high",
                reason="Confirm maternal BP repeat check attendance at Agassa PHC.",
                due_date=today + timedelta(days=2),
            )

        if not Appointment.objects.filter(facility=agassa, scheduled_date=today).exists():
            apt1 = Appointment(
                patient=amina_patient,
                facility=agassa,
                service=services_by_code["SRV-ANC"],
                booked_by=users_by_role[UserRole.RECORDS_OFFICER],
                scheduled_date=today,
                scheduled_time=time(9, 30),
                priority_tier="vulnerable",
                status="checked_in",
                checked_in_at=timezone.now() - timedelta(minutes=18),
                reason="Follow-up maternal blood pressure check [SYNTHETIC DEMO]",
            )
            apt1.assign_queue_token()
            apt1.save()

            apt2 = Appointment(
                patient=htn_patient,
                facility=agassa,
                service=services_by_code["SRV-NCD"],
                booked_by=users_by_role[UserRole.RECORDS_OFFICER],
                scheduled_date=today,
                scheduled_time=time(10, 0),
                priority_tier="scheduled",
                status="triaged",
                checked_in_at=timezone.now() - timedelta(minutes=25),
                triage_completed_at=timezone.now() - timedelta(minutes=12),
                reason="Monthly hypertension review [SYNTHETIC DEMO]",
            )
            apt2.assign_queue_token()
            apt2.save()

        if not Visit.objects.filter(visit_number="VST-OKN-2026-00001").exists():
            visit = Visit.objects.create(
                visit_number="VST-OKN-2026-00001",
                patient=htn_patient,
                facility=agassa,
                attending_staff=users_by_role[UserRole.CLINICIAN],
                visit_type="chronic_review",
                chief_complaint="Occasional mild headache and routine antihypertensive refill [SYNTHETIC DEMO]",
                clinical_assessment="Stage 2 Hypertension requiring adherence reinforcement",
                treatment_plan="Continue Amlodipine 5mg daily; check fasting blood glucose",
                follow_up_date=today + timedelta(days=14),
            )
            VitalSign.objects.create(
                visit=visit,
                patient=htn_patient,
                recorded_by=users_by_role[UserRole.NURSE_MIDWIFE],
                systolic_bp=154,
                diastolic_bp=96,
                temperature_c=36.7,
                pulse_bpm=82,
                weight_kg=76.4,
                height_cm=171.0,
                is_abnormal=True,
            )
            Diagnosis.objects.create(
                visit=visit,
                patient=htn_patient,
                diagnosed_by=users_by_role[UserRole.CLINICIAN],
                icd_code="I10",
                disease_category="hypertension",
                title="Essential (primary) hypertension",
                is_chronic_enrolled=True,
                medication_adherence="fair",
                next_review_date=today + timedelta(days=14),
            )
            rx = Prescription.objects.create(
                visit=visit,
                patient=htn_patient,
                facility=agassa,
                prescribed_by=users_by_role[UserRole.CLINICIAN],
                status="pending",
                clinical_notes="Monitor BP weekly at Agassa PHC.",
            )
            PrescriptionItem.objects.create(
                prescription=rx,
                drug=drugs_by_code["DRG-AML-5"],
                dosage_instruction="1 tablet (5mg) orally",
                frequency="Once daily",
                duration_days=30,
                quantity_prescribed=30,
            )
            LabRequest.objects.create(
                visit=visit,
                patient=htn_patient,
                facility=agassa,
                requested_by=users_by_role[UserRole.CLINICIAN],
                test_code="LAB-FBG",
                test_name="Fasting Blood Glucose",
                priority="routine",
                status="requested",
                clinical_indication="Metabolic screening for hypertensive patient",
            )
            Referral.objects.create(
                referral_number="REF-OKN-2026-0001",
                patient=htn_patient,
                visit=visit,
                source_facility=agassa,
                destination_facility=ref_hosp,
                referred_by=users_by_role[UserRole.CLINICIAN],
                urgency="routine",
                reason_for_referral="Baseline ECG and renal function electrolyte panel not available at PHC",
                provisional_diagnosis="Essential Hypertension (ICD-10: I10)",
                clinical_summary="58yo male with BP 154/96 mmHg on Amlodipine 5mg; requires secondary workup.",
                status="issued",
            )

        CommunityOutreach.objects.get_or_create(
            facility=agassa,
            title="Agassa Ward Maternal & Child Immunisation Sensitisation [SYNTHETIC DEMO]",
            scheduled_date=today + timedelta(days=4),
            defaults={
                "lead_chw": users_by_role[UserRole.CHW],
                "ward": "Okene Eba / Agassa",
                "community": "Agassa Central",
                "activity_type": "immunisation_drive",
                "status": "scheduled",
            },
        )

        # 9. Bilingual Health Education Articles (English + Validated Ebira)
        HealthEducationArticle.objects.update_or_create(
            slug="antenatal-warning-signs-and-care",
            defaults={
                "category": "maternal_health",
                "title_en": "Essential Antenatal Visits & Pregnancy Warning Signs",
                "summary_en": "Why attending all scheduled ANC contacts at your Okene PHC protects both mother and baby.",
                "body_en": (
                    "Attend at least 8 antenatal contacts starting in your first trimester. Report severe headache, "
                    "blurred vision, swollen feet/face, vaginal bleeding, or reduced baby movement immediately to "
                    "your nearest Primary Healthcare Centre."
                ),
                "title_ebira": "Eyi Antenatal Oza Onuvo ene Oyi Oza (Validated Ebira Summary)",
                "summary_ebira": "Ise obanyi PHC Okene nyi ozohu ene oyi wu la uvo.",
                "body_ebira": (
                    "Wa PHC Okene nyi antenatal checkup. Oza onuvo o nyi eresu opopo, eyi ozohu, "
                    "ko enwu oyi, wa PHC mami oza onyisi."
                ),
                "ebira_translation_validated": True,
                "validated_by": "Okene LGA Maternal Health Education Review Panel [DEMO]",
            },
        )

        record_audit_event(
            actor=users_by_role[UserRole.SYSTEM_ADMIN],
            facility=agassa,
            action="DEMO_SEED_INITIALISED",
            entity_type="System",
            entity_id="OKENE-PHC-DEMO",
            details={"facilities": len(facilities_spec), "roles_seeded": len(demo_users_spec)},
        )

        self.stdout.write(
            self.style.SUCCESS(
                f"Successfully seeded {Facility.objects.count()} Okene facilities, "
                f"{User.objects.count()} RBAC accounts (password: {DEMO_PASSWORD}), "
                f"and [SYNTHETIC DEMO] clinical records."
            )
        )
