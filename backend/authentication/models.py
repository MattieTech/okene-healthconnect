import re
import uuid
from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.core.exceptions import ValidationError
from django.db import models


def normalize_nigerian_phone(raw: str | None) -> str | None:
    if not raw:
        return None
    compact = re.sub(r"[\s\-().]", "", raw.strip())
    if not compact:
        return None
    if re.match(r"^0[789][01]\d{8}$", compact):
        return f"+234{compact[1:]}"
    if re.match(r"^234[789][01]\d{8}$", compact):
        return f"+{compact}"
    if re.match(r"^\+2340[789][01]\d{8}$", compact):
        return f"+234{compact[5:]}"
    if re.match(r"^\+[1-9]\d{7,14}$", compact):
        return compact
    return None


class UserRole(models.TextChoices):
    SYSTEM_ADMIN = "system_admin", "System Administrator"
    PHC_ADMIN = "phc_admin", "PHC Administrator"
    CLINICIAN = "clinician", "Medical Officer / Clinician"
    NURSE_MIDWIFE = "nurse_midwife", "Nurse / Midwife"
    CHW = "chw", "Community Health Worker"
    PHARMACIST = "pharmacist", "Pharmacist / Drug Dispenser"
    LAB_PERSONNEL = "lab_personnel", "Laboratory Personnel"
    RECORDS_OFFICER = "records_officer", "Medical Records Officer"
    PATIENT = "patient", "Patient / Caregiver"
    LGA_SUPERVISOR = "lga_supervisor", "LGA Health Supervisor"


STAFF_ROLE_VALUES: frozenset[str] = frozenset(
    role for role in UserRole.values if role != UserRole.PATIENT
)

# Authoritative backend RBAC permission matrix (HOD Section 5 & Section 6)
ROLE_PERMISSIONS: dict[str, list[str]] = {
    UserRole.SYSTEM_ADMIN: [
        "admin:users",
        "admin:facilities",
        "admin:rules",
        "audit:read",
        "analytics:facility",
        "analytics:lga",
    ],
    UserRole.PHC_ADMIN: [
        "admin:facility_staff",
        "admin:facilities",
        "audit:read",
        "patients:read_demographics",
        "appointments:manage",
        "pharmacy:inventory",
        "pharmacy:authorise_adjustment",
        "feedback:read",
        "analytics:facility",
    ],
    UserRole.CLINICIAN: [
        "patients:register",
        "patients:read_demographics",
        "patients:read_clinical",
        "patients:write_clinical",
        "appointments:manage",
        "consultations:write",
        "maternal:read",
        "maternal:write",
        "child_immunisation:read",
        "disease_management:write",
        "prescriptions:write",
        "lab:request",
        "lab:read",
        "referrals:write",
        "recommendations:review",
    ],
    UserRole.NURSE_MIDWIFE: [
        "patients:register",
        "patients:read_demographics",
        "patients:read_clinical",
        "appointments:manage",
        "vitals:write",
        "maternal:read",
        "maternal:write",
        "child_immunisation:read",
        "child_immunisation:write",
        "referrals:read",
        "recommendations:review",
    ],
    UserRole.CHW: [
        "patients:read_demographics",
        "community:read",
        "community:write",
        "child_immunisation:defaulters",
        "followups:write",
    ],
    UserRole.PHARMACIST: [
        "patients:read_demographics",
        "prescriptions:read",
        "pharmacy:dispense",
        "pharmacy:inventory",
    ],
    UserRole.LAB_PERSONNEL: [
        "patients:read_demographics",
        "lab:read",
        "lab:process",
    ],
    UserRole.RECORDS_OFFICER: [
        "patients:register",
        "patients:read_demographics",
        "patients:issue_card",
        "appointments:manage",
    ],
    UserRole.PATIENT: [
        "portal:own_records",
        "portal:book_appointment",
        "portal:education",
        "portal:feedback",
    ],
    UserRole.LGA_SUPERVISOR: [
        "analytics:lga",
        "analytics:facility",
        "feedback:read",
    ],
}


class UserManager(BaseUserManager):
    def create_user(
        self,
        email: str | None = None,
        phone: str | None = None,
        password: str | None = None,
        **extra_fields,
    ):
        clean_email = self.normalize_email(email).lower().strip() if email and email.strip() else None
        clean_phone = normalize_nigerian_phone(phone) if phone and phone.strip() else None

        if not clean_email and not clean_phone:
            raise ValueError("A user account requires either a valid email address or Nigerian phone number.")

        user = self.model(email=clean_email, phone=clean_phone, **extra_fields)
        if password:
            user.set_password(password)
        else:
            user.set_unusable_password()
        user.save(using=self._db)
        return user

    def create_superuser(self, email: str, password: str, **extra_fields):
        extra_fields.setdefault("role", UserRole.SYSTEM_ADMIN)
        extra_fields.setdefault("is_staff", True)
        extra_fields.setdefault("is_superuser", True)
        extra_fields.setdefault("first_name", "System")
        extra_fields.setdefault("last_name", "Administrator")
        return self.create_user(email=email, password=password, **extra_fields)


class User(AbstractBaseUser, PermissionsMixin):
    """
    Unified authentication account supporting all 10 HOD roles, Argon2id password hashing,
    email or Nigerian phone login, and facility/ward access boundaries.
    """

    GENDER_CHOICES = [
        ("female", "Female"),
        ("male", "Male"),
        ("prefer_not_to_say", "Prefer not to say"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    email = models.EmailField(unique=True, null=True, blank=True)
    phone = models.CharField(max_length=24, unique=True, null=True, blank=True)
    first_name = models.CharField(max_length=80)
    last_name = models.CharField(max_length=80)
    role = models.CharField(
        max_length=32,
        choices=UserRole.choices,
        default=UserRole.PATIENT,
        db_index=True,
    )
    secondary_roles = models.JSONField(default=list, blank=True)
    facility = models.ForeignKey(
        "facilities.Facility",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="staff_members",
    )
    assigned_facilities = models.ManyToManyField(
        "facilities.Facility",
        blank=True,
        related_name="multi_assigned_staff",
    )
    assignment_scope = models.CharField(
        max_length=24,
        choices=[
            ("facility", "Single Healthcare Centre"),
            ("multi_facility", "Multiple Healthcare Centres"),
            ("lga_wide", "Local Government Area (All Centres)"),
        ],
        default="facility",
    )
    assigned_lga = models.CharField(max_length=80, blank=True, default="Okene")
    assigned_ward = models.CharField(max_length=80, blank=True, default="")
    preferred_ward = models.CharField(max_length=80, blank=True, default="")
    date_of_birth = models.DateField(null=True, blank=True)
    gender = models.CharField(max_length=24, choices=GENDER_CHOICES, null=True, blank=True)
    emergency_contact_name = models.CharField(max_length=120, blank=True, default="")
    emergency_contact_phone = models.CharField(max_length=24, blank=True, default="")

    can_access_sensitive_clinical = models.BooleanField(default=False)
    mfa_enabled = models.BooleanField(default=False)
    onboarding_completed = models.BooleanField(default=False)
    guided_tour_progress = models.JSONField(default=dict, blank=True)
    failed_login_attempts = models.PositiveSmallIntegerField(default=0)

    is_active = models.BooleanField(default=True)
    is_staff = models.BooleanField(default=False)
    token_version = models.PositiveIntegerField(default=1)
    last_active_at = models.DateTimeField(null=True, blank=True, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    objects = UserManager()

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["first_name", "last_name"]

    class Meta:
        db_table = "users"
        ordering = ["first_name", "last_name"]

    def clean(self):
        super().clean()
        if not self.email and not self.phone:
            raise ValidationError("Either email or phone must be provided.")

    @property
    def full_name(self) -> str:
        return f"{self.first_name} {self.last_name}".strip()

    @property
    def all_roles(self) -> list[str]:
        if self.role == UserRole.PATIENT:
            return [UserRole.PATIENT]
        roles = [self.role]
        for r in self.secondary_roles or []:
            if isinstance(r, str) and r in STAFF_ROLE_VALUES and r not in roles:
                roles.append(r)
        return roles

    def has_any_role(self, allowed_roles) -> bool:
        return any(r in allowed_roles for r in self.all_roles)

    @property
    def is_staff_role(self) -> bool:
        return any(r in STAFF_ROLE_VALUES for r in self.all_roles)

    @property
    def permissions_list(self) -> list[str]:
        perms: list[str] = []
        seen: set[str] = set()
        for r in self.all_roles:
            for p in ROLE_PERMISSIONS.get(r, []):
                if p not in seen:
                    seen.add(p)
                    perms.append(p)
        if self.can_access_sensitive_clinical and "patients:read_sensitive" not in seen:
            perms.append("patients:read_sensitive")
        return perms

    def get_assigned_facilities_list(self) -> list[dict]:
        from facilities.models import Facility

        if self.assignment_scope == "lga_wide":
            qs = Facility.objects.filter(is_active=True)
            if self.assigned_lga:
                lga_qs = qs.filter(lga__iexact=self.assigned_lga)
                if lga_qs.exists():
                    qs = lga_qs
            return [{"id": str(f.id), "name": f.name, "ward": f.ward, "lga": f.lga} for f in qs.order_by("name")]

        fac_map: dict[str, dict] = {}
        if self.facility_id and self.facility:
            fac_map[str(self.facility_id)] = {
                "id": str(self.facility.id),
                "name": self.facility.name,
                "ward": self.facility.ward,
                "lga": self.facility.lga,
            }
        for f in self.assigned_facilities.filter(is_active=True).order_by("name"):
            fac_map[str(f.id)] = {"id": str(f.id), "name": f.name, "ward": f.ward, "lga": f.lga}

        if not fac_map and self.has_any_role({UserRole.SYSTEM_ADMIN, UserRole.LGA_SUPERVISOR}):
            qs = Facility.objects.filter(is_active=True)
            return [{"id": str(f.id), "name": f.name, "ward": f.ward, "lga": f.lga} for f in qs.order_by("name")]

        return list(fac_map.values())

    def is_lga_wide_scope(self) -> bool:
        if self.assignment_scope == "lga_wide":
            return True
        if self.has_any_role({UserRole.SYSTEM_ADMIN, UserRole.LGA_SUPERVISOR}):
            if not self.facility_id and not self.assigned_facilities.filter(is_active=True).exists():
                return True
        return False

    def get_authorized_facility_ids(self) -> list | None:
        """
        Return None for LGA-wide unrestricted access, or a list of authorized Facility UUIDs.
        Returns an empty list [] when a facility-scoped staff member has no assigned facility.
        """
        if self.is_lga_wide_scope():
            return None
        ids: list = []
        if self.facility_id:
            ids.append(self.facility_id)
        for fid in self.assigned_facilities.filter(is_active=True).values_list("id", flat=True):
            if fid not in ids:
                ids.append(fid)
        return ids

    def can_access_facility(self, facility_id) -> bool:
        if not facility_id:
            return False
        auth_ids = self.get_authorized_facility_ids()
        if auth_ids is None:
            return True
        return str(facility_id) in {str(fid) for fid in auth_ids}

    def resolve_operating_facility(self, requested_facility_id=None):
        """
        Resolve the active Facility for this staff user without falling back to an arbitrary facility
        when the user has no assignment.
        """
        from django.core.exceptions import PermissionDenied as DjangoPermissionDenied
        from facilities.models import Facility

        if requested_facility_id:
            fac = Facility.objects.filter(pk=requested_facility_id, is_active=True).first()
            if not fac:
                return None
            if not self.can_access_facility(fac.id):
                raise DjangoPermissionDenied("You are not assigned to this healthcare facility.")
            return fac

        if self.facility_id and self.facility and self.facility.is_active:
            return self.facility

        auth_ids = self.get_authorized_facility_ids()
        if auth_ids is None:
            return Facility.objects.filter(is_active=True, is_referral_destination=False).order_by("name").first()
        if auth_ids:
            return Facility.objects.filter(pk=auth_ids[0], is_active=True).first()
        return None

    def get_assignment_label(self) -> str:
        if self.assignment_scope == "lga_wide":
            lga_name = self.assigned_lga or "Okene"
            return f"All {lga_name} LGA Healthcare Centres"
        if self.has_any_role({UserRole.SYSTEM_ADMIN, UserRole.LGA_SUPERVISOR}) and not self.facility_id:
            lga_name = self.assigned_lga or "Okene"
            return f"All Participating {lga_name} LGA Facilities"
        facs = self.get_assigned_facilities_list()
        if not facs:
            return "No Assigned Healthcare Centre"
        if len(facs) == 1:
            f = facs[0]
            return f"{f['name']} ({f['ward']} Ward)"
        return f"{facs[0]['name']} (+{len(facs) - 1} more)"

    def has_role_permission(self, permission_code: str) -> bool:
        if not self.is_active:
            return False
        if UserRole.SYSTEM_ADMIN in self.all_roles and permission_code.startswith("admin:"):
            return True
        return permission_code in self.permissions_list

    def __str__(self) -> str:
        ident = self.email or self.phone or str(self.id)
        return f"{self.full_name} ({self.role} · {ident})"


class OfflineDevice(models.Model):
    """Registered PWA/tablet device with remote revocation support for offline clinical sync."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="offline_devices")
    facility = models.ForeignKey(
        "facilities.Facility", null=True, blank=True, on_delete=models.SET_NULL, related_name="offline_devices"
    )
    device_id = models.CharField(max_length=128, db_index=True)
    device_label = models.CharField(max_length=120)
    is_revoked = models.BooleanField(default=False, db_index=True)
    revoked_at = models.DateTimeField(null=True, blank=True)
    revoked_by = models.ForeignKey(
        User, null=True, blank=True, on_delete=models.SET_NULL, related_name="revoked_offline_devices"
    )
    last_sync_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "offline_devices"
        unique_together = [("user", "device_id")]
        ordering = ["-created_at"]


class OfflineSyncRecord(models.Model):
    """Idempotent server ledger of offline-captured records synced from field PWA devices."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    client_record_id = models.CharField(max_length=128, unique=True)
    device = models.ForeignKey(OfflineDevice, on_delete=models.CASCADE, related_name="synced_records")
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="offline_sync_records")
    record_type = models.CharField(max_length=48)
    payload_summary = models.JSONField(default=dict)
    client_captured_at = models.DateTimeField()
    server_updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "offline_sync_records"
        ordering = ["-server_updated_at"]


class PasswordResetOtp(models.Model):
    """6-digit one-time passcode for password recovery via Brevo/Zoho Email or SMS."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="reset_otps")
    otp_code = models.CharField(max_length=6)
    channel = models.CharField(max_length=16, default="email")
    expires_at = models.DateTimeField()
    is_used = models.BooleanField(default=False)
    attempts = models.PositiveSmallIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "password_reset_otps"
        ordering = ["-created_at"]
