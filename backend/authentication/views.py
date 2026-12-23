import secrets
from datetime import timedelta

from django.contrib.auth import authenticate
from django.db import transaction
from django.db.models import Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import generics, permissions, status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import InvalidToken, TokenError
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenRefreshView

from audit.services import record_audit_event
from facilities.models import Facility
from notifications.delivery import send_email_message, send_sms_message
from patients.models import PatientContact
from .models import PasswordResetOtp, User, UserRole, normalize_nigerian_phone
from .permissions import HasRolePermission
from .serializers import (
    GuidedTourProgressSerializer,
    LoginRequestSerializer,
    PatientOnboardingSerializer,
    PatientRegistrationSerializer,
    ProfileSelfUpdateSerializer,
    StaffProvisionSerializer,
    StaffUpdateSerializer,
    UserProfileSerializer,
)


def issue_tokens_for_user(user: User) -> dict[str, str]:
    refresh = RefreshToken.for_user(user)
    refresh["role"] = user.role
    refresh["roles"] = user.all_roles
    refresh["tv"] = user.token_version
    refresh["facility_id"] = str(user.facility_id) if user.facility_id else ""
    return {
        "access": str(refresh.access_token),
        "refresh": str(refresh),
    }


class ActiveUserTokenRefreshView(TokenRefreshView):
    """POST /api/v1/auth/refresh/ — Blocks token refresh for deactivated or token-revoked users."""

    def post(self, request, *args, **kwargs):
        raw_refresh = request.data.get("refresh")
        if raw_refresh:
            try:
                token = RefreshToken(raw_refresh)
                user_id = token.get("user_id")
                user = User.objects.filter(pk=user_id).first()
                if not user or not user.is_active:
                    return Response(
                        {"detail": "This account has been deactivated."},
                        status=status.HTTP_401_UNAUTHORIZED,
                    )
                token_tv = token.get("tv")
                if token_tv is not None and int(token_tv) != int(user.token_version):
                    return Response(
                        {"detail": "Session invalidated. Please sign in again."},
                        status=status.HTTP_401_UNAUTHORIZED,
                    )
            except (TokenError, InvalidToken, ValueError, TypeError):
                return Response({"detail": "Invalid or expired refresh token."}, status=status.HTTP_401_UNAUTHORIZED)
        return super().post(request, *args, **kwargs)


class PatientOrGeneralLoginView(APIView):
    """POST /api/v1/auth/login/ — Authenticates any active account by email or Nigerian phone."""

    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth_login"

    def post(self, request):
        serializer = LoginRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        identifier = serializer.validated_data["identifier"]
        password = serializer.validated_data["password"]

        user = authenticate(request, username=identifier, password=password)
        if user is None:
            record_audit_event(
                request=request,
                action="AUTH_LOGIN_FAILED",
                entity_type="User",
                details={"identifier_hint": identifier[:4] + "***"},
            )
            return Response(
                {
                    "detail": (
                        "Unable to sign in with those credentials. Check your email or phone number "
                        "and password, then try again."
                    )
                },
                status=status.HTTP_401_UNAUTHORIZED,
            )

        if not user.is_active:
            record_audit_event(
                request=request,
                actor=user,
                action="AUTH_INACTIVE_LOGIN_BLOCKED",
                entity_type="User",
                entity_id=str(user.id),
            )
            return Response(
                {
                    "detail": (
                        "This account is currently inactive. Please contact your Primary Healthcare "
                        "Centre administrator."
                    )
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        tokens = issue_tokens_for_user(user)
        record_audit_event(
            request=request,
            actor=user,
            action="AUTH_LOGIN_SUCCESS",
            entity_type="User",
            entity_id=str(user.id),
            details={"portal": "general"},
        )
        return Response({"tokens": tokens, "user": UserProfileSerializer(user).data})


class StaffLoginView(APIView):
    """POST /api/v1/auth/staff/login/ — Enforces staff-only access server-side."""

    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth_login"

    def post(self, request):
        serializer = LoginRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        identifier = serializer.validated_data["identifier"]
        password = serializer.validated_data["password"]

        user = authenticate(request, username=identifier, password=password)
        if user is None:
            record_audit_event(
                request=request,
                action="AUTH_STAFF_LOGIN_FAILED",
                entity_type="User",
                details={"identifier_hint": identifier[:4] + "***"},
            )
            return Response(
                {
                    "detail": (
                        "Unable to sign in with those credentials. Check your staff email or phone "
                        "number and password, then try again."
                    )
                },
                status=status.HTTP_401_UNAUTHORIZED,
            )

        if not user.is_active:
            record_audit_event(
                request=request,
                actor=user,
                action="AUTH_STAFF_INACTIVE_BLOCKED",
                entity_type="User",
                entity_id=str(user.id),
                details={"attempted_role": user.role},
            )
            return Response(
                {
                    "detail": (
                        "This staff account has been deactivated. Please contact your System Administrator "
                        "or PHC Administrator."
                    )
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        if not user.is_staff_role:
            record_audit_event(
                request=request,
                actor=user,
                action="AUTH_STAFF_PORTAL_DENIED",
                entity_type="User",
                entity_id=str(user.id),
                details={"attempted_role": user.role},
            )
            return Response(
                {
                    "detail": (
                        "This portal is restricted to authorized clinical and administrative staff. "
                        "If you are a patient, please use the Patient Login page."
                    )
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        tokens = issue_tokens_for_user(user)
        record_audit_event(
            request=request,
            actor=user,
            action="AUTH_STAFF_LOGIN_SUCCESS",
            entity_type="User",
            entity_id=str(user.id),
            details={"role": user.role},
        )
        return Response({"tokens": tokens, "user": UserProfileSerializer(user).data})


class PatientRegisterView(APIView):
    """POST /api/v1/auth/register/patient/ — Self-registration strictly creates a `patient` account."""

    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = PatientRegistrationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        with transaction.atomic():
            user = serializer.save()
            tokens = issue_tokens_for_user(user)
            record_audit_event(
                request=request,
                actor=user,
                action="PATIENT_SELF_REGISTERED",
                entity_type="User",
                entity_id=str(user.id),
                details={"patient_number": getattr(getattr(user, "patient_record", None), "patient_number", "")},
            )
        return Response(
            {"tokens": tokens, "user": UserProfileSerializer(user).data},
            status=status.HTTP_201_CREATED,
        )


class PatientOnboardingView(APIView):
    """POST /api/v1/auth/onboarding/ — Completes post-registration ward & emergency contact setup."""

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        serializer = PatientOnboardingSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user: User = request.user
        data = serializer.validated_data

        if data.get("skip"):
            user.onboarding_completed = True
            user.save(update_fields=["onboarding_completed", "updated_at"])
            return Response({"user": UserProfileSerializer(user).data})

        preferred_ward = data.get("preferred_ward", "").strip()
        ec_name = data.get("emergency_contact_name", "").strip()
        ec_phone = data.get("emergency_contact_phone", "").strip()

        user.preferred_ward = preferred_ward
        user.emergency_contact_name = ec_name
        user.emergency_contact_phone = ec_phone
        user.onboarding_completed = True
        user.save(
            update_fields=[
                "preferred_ward",
                "emergency_contact_name",
                "emergency_contact_phone",
                "onboarding_completed",
                "updated_at",
            ]
        )

        patient_rec = getattr(user, "patient_record", None)
        if patient_rec:
            if preferred_ward:
                matched_facility = (
                    Facility.objects.filter(
                        is_active=True, is_referral_destination=False, ward__icontains=preferred_ward
                    ).first()
                )
                patient_rec.ward = preferred_ward
                if matched_facility:
                    patient_rec.primary_facility = matched_facility
                patient_rec.save(update_fields=["ward", "primary_facility", "updated_at"])

            if ec_name and ec_phone:
                PatientContact.objects.update_or_create(
                    patient=patient_rec,
                    contact_type="emergency",
                    defaults={
                        "full_name": ec_name,
                        "relationship": "Emergency Contact",
                        "phone": ec_phone,
                        "is_primary": True,
                    },
                )

        record_audit_event(
            request=request,
            actor=user,
            action="PATIENT_ONBOARDING_COMPLETED",
            entity_type="User",
            entity_id=str(user.id),
            details={"preferred_ward": preferred_ward},
        )
        return Response({"user": UserProfileSerializer(user).data})


class CurrentUserProfileView(APIView):
    """GET/PATCH /api/v1/auth/me/ — Returns or updates server-verified profile, role, facility, and RBAC permissions."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user = User.objects.select_related("facility", "patient_record").get(pk=request.user.pk)
        return Response({"user": UserProfileSerializer(user).data})

    def patch(self, request):
        serializer = ProfileSelfUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        user: User = User.objects.select_related("facility", "patient_record").get(pk=request.user.pk)

        update_fields = ["updated_at"]
        if "first_name" in data:
            user.first_name = data["first_name"]
            update_fields.append("first_name")
        if "last_name" in data:
            user.last_name = data["last_name"]
            update_fields.append("last_name")
        if "email" in data:
            next_email = (data["email"] or "").strip().lower() or None
            if next_email and User.objects.exclude(pk=user.pk).filter(email__iexact=next_email).exists():
                return Response(
                    {"detail": "An account with this email address already exists."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            user.email = next_email
            update_fields.append("email")
        if "phone" in data:
            next_phone = data["phone"]
            if next_phone and User.objects.exclude(pk=user.pk).filter(phone=next_phone).exists():
                return Response(
                    {"detail": "An account with this phone number already exists."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            user.phone = next_phone
            update_fields.append("phone")

        if not user.email and not user.phone:
            return Response(
                {"detail": "At least one email address or phone number is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user.save(update_fields=update_fields)

        if hasattr(user, "patient_record") and user.patient_record is not None:
            patient = user.patient_record
            p_fields = []
            if "first_name" in data:
                patient.first_name = user.first_name
                p_fields.append("first_name")
            if "last_name" in data:
                patient.last_name = user.last_name
                p_fields.append("last_name")
            if "phone" in data and user.phone:
                patient.phone = user.phone
                p_fields.append("phone")
            if p_fields:
                p_fields.append("updated_at")
                patient.save(update_fields=p_fields)

        record_audit_event(
            request=request,
            actor=user,
            action="AUTH_PROFILE_UPDATED",
            entity_type="User",
            entity_id=str(user.id),
            details={"updated_fields": [f for f in update_fields if f != "updated_at"]},
        )
        return Response({"user": UserProfileSerializer(user).data})


class GuidedTourProgressView(APIView):
    """GET/POST/PATCH /api/v1/auth/guided-tour/ — Persists per-user, per-role guided tour onboarding state."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user: User = request.user
        progress = user.guided_tour_progress if isinstance(user.guided_tour_progress, dict) else {}
        return Response({"guided_tour_progress": progress})

    def post(self, request):
        return self._update_progress(request)

    def patch(self, request):
        return self._update_progress(request)

    def _update_progress(self, request):
        serializer = GuidedTourProgressSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user: User = request.user
        data = serializer.validated_data

        target_role = data.get("role") or user.role
        if target_role not in user.all_roles and target_role != user.role:
            return Response(
                {"detail": "You do not have access to this role's onboarding tour."},
                status=status.HTTP_403_FORBIDDEN,
            )

        progress = dict(user.guided_tour_progress) if isinstance(user.guided_tour_progress, dict) else {}
        now_iso = timezone.now().isoformat()
        prev_entry = progress.get(target_role, {}) if isinstance(progress.get(target_role), dict) else {}

        new_status = data["status"]
        entry = {
            "status": new_status,
            "current_step": 0 if new_status == "not_started" else data.get("current_step", 0),
            "total_steps": data.get("total_steps", prev_entry.get("total_steps", 0)),
            "completed_at": now_iso if new_status == "completed" else (None if new_status == "not_started" else prev_entry.get("completed_at")),
            "skipped_at": now_iso if new_status == "skipped" else (None if new_status in ("not_started", "completed") else prev_entry.get("skipped_at")),
            "updated_at": now_iso,
        }
        progress[target_role] = entry
        user.guided_tour_progress = progress
        user.save(update_fields=["guided_tour_progress", "updated_at"])

        if new_status in ("completed", "skipped", "not_started"):
            record_audit_event(
                request=request,
                actor=user,
                action=f"GUIDED_TOUR_{new_status.upper()}",
                entity_type="User",
                entity_id=str(user.id),
                details={"role": target_role, "current_step": entry["current_step"]},
            )

        return Response({"guided_tour_progress": progress, "role_progress": entry})


class LogoutView(APIView):
    """POST /api/v1/auth/logout/ — Audits session termination and clears active presence."""

    permission_classes = [permissions.AllowAny]

    def post(self, request):
        if request.user and request.user.is_authenticated:
            User.objects.filter(pk=request.user.pk).update(last_active_at=None)
            record_audit_event(
                request=request,
                actor=request.user,
                action="AUTH_LOGOUT",
                entity_type="User",
                entity_id=str(request.user.id),
            )
        return Response({"status": "signed_out"})


class PresenceHeartbeatView(APIView):
    """POST /api/v1/auth/presence/ — Updates authenticated user's genuine last_active_at timestamp."""

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        now = timezone.now()
        offline = bool(request.data.get("offline"))
        User.objects.filter(pk=request.user.pk).update(last_active_at=None if offline else now)
        return Response({"status": "offline" if offline else "online", "last_active_at": None if offline else now.isoformat()})


def _find_active_user_by_identifier(identifier: str) -> tuple[User | None, str]:
    raw = identifier.strip()
    if not raw:
        return None, "email"
    if "@" in raw:
        user = User.objects.filter(email__iexact=raw, is_active=True).first()
        return user, "email"
    phone = normalize_nigerian_phone(raw)
    if phone:
        user = User.objects.filter(phone=phone, is_active=True).first()
        return user, "sms"
    return None, "sms"


class PasswordRecoveryRequestView(APIView):
    """POST /api/v1/auth/password-recovery/ — Non-enumerating OTP recovery dispatch."""

    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "password_recovery"

    def post(self, request):
        identifier = str(request.data.get("identifier", "")).strip()
        user, channel = _find_active_user_by_identifier(identifier)

        if user is not None:
            otp_code = f"{secrets.randbelow(1000000):06d}"
            PasswordResetOtp.objects.filter(user=user, is_used=False).update(is_used=True)
            PasswordResetOtp.objects.create(
                user=user,
                otp_code=otp_code,
                channel=channel,
                expires_at=timezone.now() + timedelta(minutes=10),
            )
            message_body = (
                f"Your Okene HealthConnect password reset code is {otp_code}. "
                f"It expires in 10 minutes. If you did not request this, ignore this message."
            )
            if channel == "email" and user.email:
                send_email_message(
                    user.email,
                    "Okene HealthConnect — Password Reset OTP",
                    message_body,
                )
            elif user.phone:
                send_sms_message(user.phone, message_body)
            elif user.email:
                send_email_message(
                    user.email,
                    "Okene HealthConnect — Password Reset OTP",
                    message_body,
                )

        record_audit_event(
            request=request,
            actor=user,
            action="AUTH_PASSWORD_RECOVERY_REQUESTED",
            entity_type="User",
            entity_id=str(user.id) if user else "",
            details={"channel": channel, "matched": user is not None},
        )
        return Response(
            {
                "status": "dispatched",
                "message": (
                    "If an account matches those details, a 6-digit verification code has been dispatched "
                    "through the configured communication channel."
                ),
            }
        )


class PasswordRecoveryVerifyOtpView(APIView):
    """POST /api/v1/auth/password-recovery/verify/ — Verify 6-digit OTP and reset password."""

    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "password_recovery"

    def post(self, request):
        identifier = str(request.data.get("identifier", "")).strip()
        otp_code = str(request.data.get("otp_code", "")).strip()
        new_password = str(request.data.get("new_password", ""))

        if not identifier or not otp_code or not new_password:
            return Response(
                {"detail": "Identifier, verification code, and new password are required."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if len(new_password) < 8:
            return Response(
                {"detail": "New password must be at least 8 characters long."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user, _ = _find_active_user_by_identifier(identifier)
        if user is None:
            return Response(
                {"detail": "Invalid or expired verification code."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        otp_record = (
            PasswordResetOtp.objects.filter(
                user=user,
                is_used=False,
                expires_at__gt=timezone.now(),
                attempts__lt=5,
            )
            .order_by("-created_at")
            .first()
        )
        if otp_record is None:
            return Response(
                {"detail": "Invalid or expired verification code."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not secrets.compare_digest(otp_record.otp_code, otp_code):
            otp_record.attempts += 1
            otp_record.save(update_fields=["attempts"])
            return Response(
                {"detail": "Invalid or expired verification code."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user.set_password(new_password)
        user.save(update_fields=["password"])
        otp_record.is_used = True
        otp_record.save(update_fields=["is_used"])

        record_audit_event(
            request=request,
            actor=user,
            action="AUTH_PASSWORD_RECOVERY_COMPLETED",
            entity_type="User",
            entity_id=str(user.id),
            details={"channel": otp_record.channel},
        )
        return Response(
            {
                "status": "password_reset",
                "message": "Your password has been reset successfully. You can now sign in.",
            }
        )


class UpdatePasswordView(APIView):
    """POST /api/v1/auth/password-update/ — Updates password for an authenticated session."""

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        current_password = request.data.get("current_password")
        new_password = str(request.data.get("password", ""))
        user: User = request.user
        if not current_password or not user.check_password(str(current_password)):
            return Response(
                {"detail": "Your current password is incorrect."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if len(new_password) < 8:
            return Response(
                {"detail": "Password must be at least 8 characters long."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        user.set_password(new_password)
        user.save(update_fields=["password", "updated_at"])
        record_audit_event(
            request=request,
            actor=user,
            action="AUTH_PASSWORD_UPDATED",
            entity_type="User",
            entity_id=str(user.id),
        )
        return Response({"status": "password_updated"})


def _resolve_staff_assignments(actor: User, data: dict, current_user: User | None = None):
    primary_role = data.get("role", current_user.role if current_user else UserRole.CLINICIAN)
    raw_secondary = data.get("secondary_roles", current_user.secondary_roles if current_user else [])
    secondary_roles = [r for r in (raw_secondary or []) if r != primary_role and r != UserRole.PATIENT]

    if not actor.has_any_role({UserRole.SYSTEM_ADMIN}):
        restricted = {UserRole.SYSTEM_ADMIN, UserRole.LGA_SUPERVISOR}
        if primary_role in restricted or any(r in restricted for r in secondary_roles):
            raise PermissionDenied("PHC Administrators cannot assign System Admin or LGA Supervisor roles.")

    scope = data.get("assignment_scope", current_user.assignment_scope if current_user else "facility")
    assigned_lga = (data.get("assigned_lga", current_user.assigned_lga if current_user else "Okene") or "Okene").strip()

    if not actor.has_any_role({UserRole.SYSTEM_ADMIN}):
        scope = "facility"
        fac_ids = [actor.facility_id] if actor.facility_id else []
    else:
        has_facility_input = "facility_id" in data or "facility_ids" in data
        if current_user is not None and not has_facility_input and scope == current_user.assignment_scope:
            if scope == "lga_wide":
                fac_ids = []
            else:
                fac_ids = []
                if current_user.facility_id:
                    fac_ids.append(current_user.facility_id)
                for fid in current_user.assigned_facilities.filter(is_active=True).values_list("id", flat=True):
                    if fid not in fac_ids:
                        fac_ids.append(fid)
        else:
            fac_ids = list(dict.fromkeys([fid for fid in (data.get("facility_ids") or []) if fid]))
            single_fid = data.get("facility_id")
            if single_fid and single_fid not in fac_ids:
                fac_ids.insert(0, single_fid)

            if scope == "lga_wide":
                fac_ids = []
            elif scope == "multi_facility" and not fac_ids:
                raise ValidationError({"facility_ids": "Select at least one healthcare centre for multi-centre assignment."})
            elif scope == "facility":
                if single_fid:
                    fac_ids = [single_fid]
                elif "facility_id" in data and single_fid is None:
                    # Explicit unassignment of single facility
                    fac_ids = []
                elif fac_ids:
                    fac_ids = [fac_ids[0]]

    if fac_ids:
        fac_by_id = {f.id: f for f in Facility.objects.filter(pk__in=fac_ids, is_active=True)}
        facilities = [fac_by_id[fid] for fid in fac_ids if fid in fac_by_id]
    else:
        facilities = []
    primary_fac = facilities[0] if facilities else None
    return primary_role, secondary_roles, scope, assigned_lga, primary_fac, facilities


class StaffDirectoryAndProvisionView(generics.ListCreateAPIView):
    """
    GET / POST /api/v1/auth/staff-accounts/
    System Admin manages all staff across Okene LGA; PHC Admin views/creates non-system-admin staff for their facility.
    """

    permission_classes = [HasRolePermission]
    allowed_roles = [UserRole.SYSTEM_ADMIN, UserRole.PHC_ADMIN]

    def get_serializer_class(self):
        if self.request.method == "POST":
            return StaffProvisionSerializer
        return UserProfileSerializer

    def get_queryset(self):
        qs = (
            User.objects.select_related("facility")
            .prefetch_related("assigned_facilities")
            .exclude(role=UserRole.PATIENT)
        )
        user: User = self.request.user
        if not user.has_any_role({UserRole.SYSTEM_ADMIN}):
            qs = qs.filter(Q(facility_id=user.facility_id) | Q(assigned_facilities__id=user.facility_id)).distinct()

        q = self.request.query_params.get("q", "").strip()
        if q:
            qs = qs.filter(
                Q(first_name__icontains=q)
                | Q(last_name__icontains=q)
                | Q(email__icontains=q)
                | Q(phone__icontains=q)
            )
        status_f = self.request.query_params.get("status", "").strip().lower()
        if status_f == "active":
            qs = qs.filter(is_active=True)
        elif status_f == "inactive":
            qs = qs.filter(is_active=False)

        role_f = self.request.query_params.get("role", "").strip()
        if role_f:
            qs = qs.filter(Q(role=role_f) | Q(secondary_roles__contains=[role_f]))

        fac_f = self.request.query_params.get("facility", "").strip()
        if fac_f:
            qs = qs.filter(Q(facility_id=fac_f) | Q(assigned_facilities__id=fac_f)).distinct()

        return qs

    def create(self, request, *args, **kwargs):
        serializer = StaffProvisionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        actor: User = request.user
        data = serializer.validated_data

        primary_role, secondary_roles, scope, assigned_lga, primary_fac, facilities = _resolve_staff_assignments(
            actor, data
        )

        with transaction.atomic():
            new_staff = User.objects.create_user(
                email=data["email"],
                phone=data.get("phone"),
                password=data["password"],
                first_name=data["first_name"].strip(),
                last_name=data["last_name"].strip(),
                role=primary_role,
                secondary_roles=secondary_roles,
                facility=primary_fac,
                assignment_scope=scope,
                assigned_lga=assigned_lga,
                assigned_ward=data.get("assigned_ward", "") or (primary_fac.ward if primary_fac else ""),
                can_access_sensitive_clinical=data.get("can_access_sensitive_clinical", False),
                onboarding_completed=True,
                is_staff=(UserRole.SYSTEM_ADMIN in [primary_role, *secondary_roles]),
            )
            if facilities:
                new_staff.assigned_facilities.set(facilities)

            record_audit_event(
                request=request,
                actor=actor,
                facility=primary_fac,
                action="STAFF_ACCOUNT_PROVISIONED",
                entity_type="User",
                entity_id=str(new_staff.id),
                details={
                    "roles": new_staff.all_roles,
                    "assignment_scope": scope,
                    "facility_ids": [str(f.id) for f in facilities],
                    "email": new_staff.email,
                },
            )
        return Response(UserProfileSerializer(new_staff).data, status=status.HTTP_201_CREATED)


class StaffAccountDetailView(APIView):
    """GET / PATCH / DELETE /api/v1/auth/staff-accounts/<uuid:pk>/"""

    permission_classes = [HasRolePermission]
    allowed_roles = [UserRole.SYSTEM_ADMIN, UserRole.PHC_ADMIN]

    def _get_target(self, actor: User, pk) -> User:
        target = get_object_or_404(
            User.objects.select_related("facility").prefetch_related("assigned_facilities").exclude(role=UserRole.PATIENT),
            pk=pk,
        )
        if not actor.has_any_role({UserRole.SYSTEM_ADMIN}):
            if not actor.facility_id or not target.can_access_facility(actor.facility_id) or target.has_any_role({UserRole.SYSTEM_ADMIN, UserRole.LGA_SUPERVISOR}):
                raise PermissionDenied("PHC Administrators can only manage staff assigned to their own facility.")
        return target

    def get(self, request, pk):
        target = self._get_target(request.user, pk)
        return Response(UserProfileSerializer(target).data)

    def patch(self, request, pk):
        actor: User = request.user
        target = self._get_target(actor, pk)
        serializer = StaffUpdateSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        d = serializer.validated_data

        if target.id == actor.id:
            if "role" in d or "secondary_roles" in d or "is_active" in d:
                return Response(
                    {"detail": "You cannot modify your own roles or active status."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

        if "email" in d:
            clean_email = d["email"].strip().lower()
            if User.objects.filter(email__iexact=clean_email).exclude(pk=target.pk).exists():
                raise ValidationError({"email": "Another account already uses this email address."})
            target.email = clean_email

        if "phone" in d:
            clean_phone = d["phone"]
            if clean_phone and User.objects.filter(phone=clean_phone).exclude(pk=target.pk).exists():
                raise ValidationError({"phone": "Another account already uses this phone number."})
            target.phone = clean_phone

        for field in ("first_name", "last_name", "assigned_ward"):
            if field in d:
                setattr(target, field, d[field].strip())

        if "can_access_sensitive_clinical" in d:
            target.can_access_sensitive_clinical = bool(d["can_access_sensitive_clinical"])

        invalidate_tokens = False
        if "is_active" in d:
            if target.is_active != bool(d["is_active"]):
                invalidate_tokens = True
            target.is_active = bool(d["is_active"])
            if not target.is_active:
                target.last_active_at = None

        if any(k in d for k in ("role", "secondary_roles", "facility_id", "facility_ids", "assignment_scope", "assigned_lga")):
            prev_fac_id = target.facility_id
            prev_scope = target.assignment_scope
            prev_fac_ids = set(target.assigned_facilities.values_list("id", flat=True))
            primary_role, secondary_roles, scope, assigned_lga, primary_fac, facilities = _resolve_staff_assignments(
                actor, d, current_user=target
            )
            if primary_role != target.role or secondary_roles != (target.secondary_roles or []):
                invalidate_tokens = True
            target.role = primary_role
            target.secondary_roles = secondary_roles
            target.assignment_scope = scope
            target.assigned_lga = assigned_lga
            target.facility = primary_fac
            target.is_staff = UserRole.SYSTEM_ADMIN in [primary_role, *secondary_roles]
            target.save()
            target.assigned_facilities.set(facilities)
            new_fac_ids = {f.id for f in facilities}
            if prev_fac_id != target.facility_id or prev_scope != scope or prev_fac_ids != new_fac_ids:
                invalidate_tokens = True
        else:
            target.save()

        new_pw = d.get("password", "")
        if new_pw:
            target.set_password(new_pw)
            invalidate_tokens = True
            target.save(update_fields=["password"])

        if invalidate_tokens:
            target.token_version += 1
            target.save(update_fields=["token_version"])

        record_audit_event(
            request=request,
            actor=actor,
            facility=target.facility,
            action="STAFF_ACCOUNT_UPDATED",
            entity_type="User",
            entity_id=str(target.id),
            details={"roles": target.all_roles, "is_active": target.is_active, "scope": target.assignment_scope},
        )
        target.refresh_from_db()
        return Response(UserProfileSerializer(target).data)

    def delete(self, request, pk):
        actor: User = request.user
        if not actor.has_any_role({UserRole.SYSTEM_ADMIN}):
            raise PermissionDenied("Only System Administrators can permanently delete staff accounts.")
        target = self._get_target(actor, pk)
        if target.id == actor.id:
            return Response({"detail": "You cannot delete your own active account."}, status=status.HTTP_400_BAD_REQUEST)

        from appointments.models import Appointment
        from consultations.models import Visit
        from referrals.models import Referral

        has_clinical_history = (
            Visit.objects.filter(attending_staff=target).exists()
            or Appointment.objects.filter(Q(booked_by=target) | Q(assigned_clinician=target)).exists()
            or Referral.objects.filter(referred_by=target).exists()
        )
        if has_clinical_history:
            return Response(
                {
                    "detail": (
                        "This staff member has clinical history and cannot be permanently deleted "
                        "to preserve medical record integrity. Please deactivate the account instead."
                    )
                },
                status=status.HTTP_409_CONFLICT,
            )

        deleted_email = target.email
        deleted_id = str(target.id)
        target.delete()
        record_audit_event(
            request=request,
            actor=actor,
            action="STAFF_ACCOUNT_DELETED",
            entity_type="User",
            entity_id=deleted_id,
            details={"email": deleted_email},
        )
        return Response(status=status.HTTP_204_NO_CONTENT)


class StaffAccountToggleActiveView(APIView):
    """POST /api/v1/auth/staff-accounts/<uuid:pk>/toggle-active/"""

    permission_classes = [HasRolePermission]
    allowed_roles = [UserRole.SYSTEM_ADMIN, UserRole.PHC_ADMIN]

    def post(self, request, pk):
        actor: User = request.user
        target = get_object_or_404(User.objects.exclude(role=UserRole.PATIENT), pk=pk)
        if target.id == actor.id:
            return Response({"detail": "You cannot deactivate your own active account."}, status=status.HTTP_400_BAD_REQUEST)
        if not actor.has_any_role({UserRole.SYSTEM_ADMIN}):
            if not actor.facility_id or not target.can_access_facility(actor.facility_id) or target.has_any_role({UserRole.SYSTEM_ADMIN, UserRole.LGA_SUPERVISOR}):
                raise PermissionDenied("PHC Administrators can only manage staff assigned to their own facility.")

        target.is_active = not target.is_active
        target.token_version += 1
        update_fields = ["is_active", "token_version"]
        if not target.is_active:
            target.last_active_at = None
            update_fields.append("last_active_at")
        target.save(update_fields=update_fields)
        record_audit_event(
            request=request,
            actor=actor,
            facility=target.facility,
            action="STAFF_ACCOUNT_STATUS_CHANGED",
            entity_type="User",
            entity_id=str(target.id),
            details={"is_active": target.is_active, "email": target.email},
        )
        return Response(UserProfileSerializer(target).data)
