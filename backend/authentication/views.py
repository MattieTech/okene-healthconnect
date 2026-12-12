import secrets
from datetime import timedelta

from django.contrib.auth import authenticate
from django.db import transaction
from django.utils import timezone
from rest_framework import generics, permissions, status
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken

from audit.services import record_audit_event
from facilities.models import Facility
from notifications.delivery import send_email_message, send_sms_message
from patients.models import PatientContact
from .models import PasswordResetOtp, User, UserRole, normalize_nigerian_phone
from .permissions import HasRolePermission
from .serializers import (
    LoginRequestSerializer,
    PatientOnboardingSerializer,
    PatientRegistrationSerializer,
    StaffProvisionSerializer,
    UserProfileSerializer,
)


def issue_tokens_for_user(user: User) -> dict[str, str]:
    refresh = RefreshToken.for_user(user)
    refresh["role"] = user.role
    refresh["facility_id"] = str(user.facility_id) if user.facility_id else ""
    return {
        "access": str(refresh.access_token),
        "refresh": str(refresh),
    }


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

        if not user.is_active or not user.is_staff_role:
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
    """GET /api/v1/auth/me/ — Returns server-verified profile, role, facility, and RBAC permissions."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user = User.objects.select_related("facility", "patient_record").get(pk=request.user.pk)
        return Response({"user": UserProfileSerializer(user).data})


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
        new_password = str(request.data.get("password", ""))
        if len(new_password) < 8:
            return Response(
                {"detail": "Password must be at least 8 characters long."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        user: User = request.user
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
        qs = User.objects.select_related("facility").exclude(role=UserRole.PATIENT)
        user: User = self.request.user
        if user.role == UserRole.PHC_ADMIN:
            qs = qs.filter(facility_id=user.facility_id)
        return qs

    def create(self, request, *args, **kwargs):
        serializer = StaffProvisionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        actor: User = request.user
        data = serializer.validated_data

        target_role = data["role"]
        facility_id = data.get("facility_id")

        if actor.role == UserRole.PHC_ADMIN:
            if target_role in (UserRole.SYSTEM_ADMIN, UserRole.LGA_SUPERVISOR):
                raise PermissionDenied("PHC Administrators cannot provision System Admin or LGA Supervisor accounts.")
            facility_id = actor.facility_id

        facility = Facility.objects.filter(pk=facility_id).first() if facility_id else None
        new_staff = User.objects.create_user(
            email=data["email"],
            phone=data.get("phone"),
            password=data["password"],
            first_name=data["first_name"],
            last_name=data["last_name"],
            role=target_role,
            facility=facility,
            assigned_ward=data.get("assigned_ward", "") or (facility.ward if facility else ""),
            can_access_sensitive_clinical=data.get("can_access_sensitive_clinical", False),
            onboarding_completed=True,
            is_staff=(target_role == UserRole.SYSTEM_ADMIN),
        )

        record_audit_event(
            request=request,
            actor=actor,
            facility=facility,
            action="STAFF_ACCOUNT_PROVISIONED",
            entity_type="User",
            entity_id=str(new_staff.id),
            details={"new_role": target_role, "email": new_staff.email},
        )
        return Response(UserProfileSerializer(new_staff).data, status=status.HTTP_201_CREATED)


class StaffAccountToggleActiveView(APIView):
    """POST /api/v1/auth/staff-accounts/<uuid:pk>/toggle-active/"""

    permission_classes = [HasRolePermission]
    allowed_roles = [UserRole.SYSTEM_ADMIN, UserRole.PHC_ADMIN]

    def post(self, request, pk):
        actor: User = request.user
        target = get_object_or_404(User.objects.exclude(role=UserRole.PATIENT), pk=pk)
        if target.id == actor.id:
            return Response({"detail": "You cannot deactivate your own active account."}, status=status.HTTP_400_BAD_REQUEST)
        if actor.role == UserRole.PHC_ADMIN:
            if target.facility_id != actor.facility_id or target.role in (UserRole.SYSTEM_ADMIN, UserRole.LGA_SUPERVISOR):
                raise PermissionDenied("PHC Administrators can only manage staff assigned to their own facility.")

        target.is_active = not target.is_active
        target.save(update_fields=["is_active"])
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
