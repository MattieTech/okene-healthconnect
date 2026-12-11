from django.db import transaction
from django.shortcuts import get_object_or_404
from rest_framework import permissions, status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from audit.services import record_audit_event
from authentication.models import User, UserRole
from facilities.models import Facility
from patients.models import Patient
from .models import ANCEpisode, ANCVisit, FamilyPlanningRecord, PostnatalVisit
from .serializers import (
    ANCEpisodeCreateSerializer,
    ANCEpisodeReadSerializer,
    ANCVisitCreateSerializer,
    ANCVisitReadSerializer,
    DeliveryOutcomeSerializer,
    FamilyPlanningCreateSerializer,
    FamilyPlanningReadSerializer,
    PostnatalVisitCreateSerializer,
    PostnatalVisitReadSerializer,
)
from .services import (
    calculate_edd_naegele,
    calculate_gestational_weeks,
    evaluate_anc_risk_flags,
    trigger_maternal_risk_alert,
)


def _resolve_facility(user: User, patient: Patient | None = None) -> Facility:
    if user.facility:
        return user.facility
    if patient and patient.primary_facility:
        return patient.primary_facility
    return Facility.objects.filter(is_active=True, is_referral_destination=False).first()


class ANCEpisodeListAndCreateView(APIView):
    """
    GET / POST /api/v1/maternal/episodes/
    Restricted to Nurse/Midwife & Medical Officer (or aggregated counts for LGA Supervisor).
    """

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user: User = request.user
        if user.role in (UserRole.LGA_SUPERVISOR, UserRole.SYSTEM_ADMIN):
            qs = ANCEpisode.objects.all()
            return Response(
                {
                    "deidentified_mode": True,
                    "active_pregnancies": qs.filter(status="active").count(),
                    "high_risk_pregnancies": qs.filter(status="active", risk_level="high").count(),
                    "delivered_count": qs.filter(status="delivered").count(),
                    "results": [],
                }
            )

        if not user.has_role_permission("maternal:read"):
            raise PermissionDenied("Your role is not permitted to access maternal and antenatal records.")

        qs = ANCEpisode.objects.select_related("patient", "facility", "planned_delivery_facility").prefetch_related(
            "anc_visits__recorded_by", "postnatal_visits__recorded_by"
        )
        if user.facility_id:
            qs = qs.filter(facility_id=user.facility_id)

        status_filter = request.query_params.get("status", "").strip()
        risk_filter = request.query_params.get("risk_level", "").strip()
        if status_filter:
            qs = qs.filter(status=status_filter)
        if risk_filter:
            qs = qs.filter(risk_level=risk_filter)

        items = qs[:50]
        return Response(
            {
                "deidentified_mode": False,
                "active_pregnancies": qs.filter(status="active").count(),
                "high_risk_pregnancies": qs.filter(status="active", risk_level="high").count(),
                "results": ANCEpisodeReadSerializer(items, many=True).data,
            }
        )

    def post(self, request):
        user: User = request.user
        if not user.has_role_permission("maternal:write"):
            raise PermissionDenied("Only Nurses/Midwives and Clinicians can register antenatal pregnancies.")

        serializer = ANCEpisodeCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        v = serializer.validated_data

        patient = get_object_or_404(Patient.objects.select_related("primary_facility"), pk=v["patient_id"], is_active=True)
        facility = _resolve_facility(user, patient)

        if ANCEpisode.objects.filter(patient=patient, status="active").exists():
            raise ValidationError({"detail": f"{patient.full_name} already has an active antenatal care episode."})

        edd = v.get("edd_date") or calculate_edd_naegele(v["lmp_date"])
        planned_fac = (
            Facility.objects.filter(pk=v["planned_delivery_facility_id"]).first()
            if v.get("planned_delivery_facility_id")
            else (facility if facility.has_delivery_services else None)
        )
        initial_risk = "moderate" if v.get("previous_caesarean") else "low"

        episode = ANCEpisode.objects.create(
            patient=patient,
            facility=facility,
            registered_by=user,
            gravida=v["gravida"],
            para=v["para"],
            lmp_date=v["lmp_date"],
            edd_date=edd,
            edd_calculation_method=v.get("edd_calculation_method", "lmp_naegele"),
            previous_caesarean=v.get("previous_caesarean", False),
            obstetric_history_notes=v.get("obstetric_history_notes", "").strip(),
            risk_level=initial_risk,
            planned_delivery_facility=planned_fac,
            delivery_plan_notes=v.get("delivery_plan_notes", "").strip(),
        )
        record_audit_event(
            request=request,
            actor=user,
            facility=facility,
            action="ANC_EPISODE_REGISTERED",
            entity_type="ANCEpisode",
            entity_id=str(episode.id),
            details={"patient_number": patient.patient_number, "edd": edd.isoformat()},
        )
        return Response(ANCEpisodeReadSerializer(episode).data, status=status.HTTP_201_CREATED)


class ANCVisitCreateView(APIView):
    """POST /api/v1/maternal/episodes/<uuid:pk>/visits/ — Log ANC observations & evaluate risk thresholds."""

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        user: User = request.user
        if not user.has_role_permission("maternal:write"):
            raise PermissionDenied("Only Nurses/Midwives and Clinicians can record antenatal observations.")

        episode = get_object_or_404(ANCEpisode.objects.select_related("patient", "facility"), pk=pk)
        if user.facility_id and episode.facility_id != user.facility_id:
            raise PermissionDenied("Facility access boundary: ANC episode belongs to another Okene PHC.")

        serializer = ANCVisitCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        v = serializer.validated_data

        visit_date = v["visit_date"]
        ga_weeks = calculate_gestational_weeks(episode.lmp_date, visit_date)
        contact_num = episode.anc_visits.count() + 1

        hb_float = float(v["haemoglobin_g_dl"]) if v.get("haemoglobin_g_dl") is not None else None
        flags, suggested_risk, requires_review = evaluate_anc_risk_flags(
            systolic_bp=v["systolic_bp"],
            diastolic_bp=v["diastolic_bp"],
            haemoglobin_g_dl=hb_float,
            urine_protein=v.get("urine_protein", "negative"),
            fetal_heart_rate=v.get("fetal_heart_rate"),
            oedema_present=v.get("oedema_present", False),
            previous_caesarean=episode.previous_caesarean,
        )

        with transaction.atomic():
            anc_visit = ANCVisit.objects.create(
                anc_episode=episode,
                recorded_by=user,
                contact_number=contact_num,
                visit_date=visit_date,
                gestational_age_weeks=ga_weeks,
                systolic_bp=v["systolic_bp"],
                diastolic_bp=v["diastolic_bp"],
                weight_kg=v["weight_kg"],
                fundal_height_cm=v.get("fundal_height_cm"),
                fetal_heart_rate=v.get("fetal_heart_rate"),
                fetal_presentation=v.get("fetal_presentation", ""),
                oedema_present=v.get("oedema_present", False),
                urine_protein=v.get("urine_protein", "negative"),
                urine_glucose=v.get("urine_glucose", "negative"),
                haemoglobin_g_dl=v.get("haemoglobin_g_dl"),
                iptp_sp_given=v.get("iptp_sp_given", False),
                tt_vaccine_given=v.get("tt_vaccine_given", False),
                iron_folate_dispensed=v.get("iron_folate_dispensed", True),
                health_education_topics=v.get("health_education_topics", ""),
                risk_flags=flags,
                requires_clinician_review=requires_review,
                next_appointment_date=v.get("next_appointment_date"),
                clinical_notes=v.get("clinical_notes", ""),
            )

            rank = {"low": 0, "moderate": 1, "high": 2}
            if rank.get(suggested_risk, 0) > rank.get(episode.risk_level, 0):
                episode.risk_level = suggested_risk
                episode.save(update_fields=["risk_level", "updated_at"])

            if requires_review:
                trigger_maternal_risk_alert(episode=episode, flags=flags, gestational_weeks=ga_weeks)

            record_audit_event(
                request=request,
                actor=user,
                facility=episode.facility,
                action="ANC_VISIT_RECORDED",
                entity_type="ANCVisit",
                entity_id=str(anc_visit.id),
                details={
                    "patient_number": episode.patient.patient_number,
                    "contact_number": contact_num,
                    "risk_flags": flags,
                },
            )

        return Response(ANCVisitReadSerializer(anc_visit).data, status=status.HTTP_201_CREATED)


class RecordDeliveryOutcomeView(APIView):
    """
    POST /api/v1/maternal/episodes/<uuid:pk>/delivery/
    Capability-gated: only permitted at Okene PHCs with `has_delivery_services = True` (HOD Section 4.3 viii).
    """

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        user: User = request.user
        if not user.has_role_permission("maternal:write"):
            raise PermissionDenied("Only Nurses/Midwives and Clinicians can record delivery outcomes.")

        episode = get_object_or_404(ANCEpisode.objects.select_related("patient", "facility"), pk=pk)
        if not episode.facility.has_delivery_services:
            raise ValidationError(
                {
                    "detail": (
                        f"{episode.facility.name} does not provide maternity delivery services. "
                        "Refer the patient or record delivery at a delivery-enabled facility."
                    )
                }
            )

        serializer = DeliveryOutcomeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        v = serializer.validated_data

        episode.status = "delivered"
        episode.delivery_date = v["delivery_date"]
        episode.delivery_mode = v["delivery_mode"].strip()
        episode.delivery_outcome = v["delivery_outcome"].strip()
        episode.save(update_fields=["status", "delivery_date", "delivery_mode", "delivery_outcome", "updated_at"])

        record_audit_event(
            request=request,
            actor=user,
            facility=episode.facility,
            action="MATERNAL_DELIVERY_RECORDED",
            entity_type="ANCEpisode",
            entity_id=str(episode.id),
            details={"delivery_mode": episode.delivery_mode, "outcome": episode.delivery_outcome},
        )
        return Response(ANCEpisodeReadSerializer(episode).data)


class PostnatalVisitListCreateView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user: User = request.user
        if not user.has_role_permission("maternal:read"):
            raise PermissionDenied("Your role is not permitted to view postnatal records.")
        qs = PostnatalVisit.objects.select_related("mother_patient", "recorded_by").all()
        if user.facility_id:
            qs = qs.filter(mother_patient__primary_facility_id=user.facility_id)
        return Response({"results": PostnatalVisitReadSerializer(qs[:40], many=True).data})

    def post(self, request):
        user: User = request.user
        if not user.has_role_permission("maternal:write"):
            raise PermissionDenied("Only Nurses/Midwives and Clinicians can record postnatal visits.")

        serializer = PostnatalVisitCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        v = serializer.validated_data

        mother = get_object_or_404(Patient, pk=v["mother_patient_id"], is_active=True)
        ep = ANCEpisode.objects.filter(pk=v["anc_episode_id"]).first() if v.get("anc_episode_id") else None

        pnc = PostnatalVisit.objects.create(
            anc_episode=ep,
            mother_patient=mother,
            recorded_by=user,
            visit_timing=v["visit_timing"],
            visit_date=v["visit_date"],
            maternal_bp=v.get("maternal_bp", ""),
            maternal_temp_c=v.get("maternal_temp_c"),
            uterine_involution_normal=v.get("uterine_involution_normal", True),
            breastfeeding_counselled=v.get("breastfeeding_counselled", True),
            newborn_cord_status=v.get("newborn_cord_status", "clean_and_dry"),
            newborn_weight_kg=v.get("newborn_weight_kg"),
            notes=v.get("notes", ""),
            next_visit_date=v.get("next_visit_date"),
        )
        record_audit_event(
            request=request,
            actor=user,
            facility=_resolve_facility(user, mother),
            action="POSTNATAL_VISIT_RECORDED",
            entity_type="PostnatalVisit",
            entity_id=str(pnc.id),
            details={"timing": pnc.visit_timing},
        )
        return Response(PostnatalVisitReadSerializer(pnc).data, status=status.HTTP_201_CREATED)


class FamilyPlanningListCreateView(APIView):
    """
    GET / POST /api/v1/maternal/family-planning/
    Confidential reproductive health records (HOD Section 2.1.4e & 8.2):
    Requires BOTH `maternal:write` / `maternal:read` AND `can_access_sensitive_clinical = True`.
    """

    permission_classes = [permissions.IsAuthenticated]

    def _assert_fp_clearance(self, user: User):
        if not (user.has_role_permission("maternal:read") and user.can_access_sensitive_clinical):
            raise PermissionDenied(
                "Confidential Family Planning records require maternal clinical role AND sensitive-record clearance."
            )

    def get(self, request):
        user: User = request.user
        self._assert_fp_clearance(user)
        qs = FamilyPlanningRecord.objects.select_related("patient", "recorded_by").all()
        if user.facility_id:
            qs = qs.filter(facility_id=user.facility_id)
        return Response({"results": FamilyPlanningReadSerializer(qs[:40], many=True).data})

    def post(self, request):
        user: User = request.user
        self._assert_fp_clearance(user)
        serializer = FamilyPlanningCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        v = serializer.validated_data

        patient = get_object_or_404(Patient.objects.select_related("primary_facility"), pk=v["patient_id"], is_active=True)
        facility = _resolve_facility(user, patient)

        fp = FamilyPlanningRecord.objects.create(
            patient=patient,
            facility=facility,
            recorded_by=user,
            visit_date=v["visit_date"],
            counselling_provided=v.get("counselling_provided", True),
            method_category=v["method_category"],
            acceptor_type=v["acceptor_type"],
            next_follow_up_date=v.get("next_follow_up_date"),
            confidential_notes=v.get("confidential_notes", ""),
        )
        record_audit_event(
            request=request,
            actor=user,
            facility=facility,
            action="FAMILY_PLANNING_RECORDED",
            entity_type="FamilyPlanningRecord",
            entity_id=str(fp.id),
            details={"patient_number": patient.patient_number, "method": fp.method_category},
        )
        return Response(FamilyPlanningReadSerializer(fp).data, status=status.HTTP_201_CREATED)
