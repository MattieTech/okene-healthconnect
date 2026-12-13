from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers
from facilities.models import Facility
from patients.models import Patient, PatientConsent
from .models import STAFF_ROLE_VALUES, User, UserRole, normalize_nigerian_phone


class UserProfileSerializer(serializers.ModelSerializer):
    role_label = serializers.CharField(source="get_role_display", read_only=True)
    all_roles = serializers.ListField(read_only=True)
    roles_display = serializers.SerializerMethodField()
    facility_name = serializers.CharField(source="facility.name", read_only=True, default=None)
    facility_code = serializers.CharField(source="facility.code", read_only=True, default=None)
    facility_ward = serializers.CharField(source="facility.ward", read_only=True, default=None)
    assigned_facilities = serializers.SerializerMethodField()
    assigned_facility_ids = serializers.SerializerMethodField()
    assignment_label = serializers.SerializerMethodField()
    permissions = serializers.ListField(source="permissions_list", read_only=True)
    patient_number = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            "id",
            "email",
            "phone",
            "first_name",
            "last_name",
            "role",
            "role_label",
            "secondary_roles",
            "all_roles",
            "roles_display",
            "facility",
            "facility_name",
            "facility_code",
            "facility_ward",
            "assigned_facilities",
            "assigned_facility_ids",
            "assignment_scope",
            "assigned_lga",
            "assignment_label",
            "assigned_ward",
            "preferred_ward",
            "date_of_birth",
            "gender",
            "emergency_contact_name",
            "emergency_contact_phone",
            "can_access_sensitive_clinical",
            "mfa_enabled",
            "onboarding_completed",
            "guided_tour_progress",
            "is_active",
            "permissions",
            "patient_number",
        ]
        read_only_fields = ["id", "role", "facility", "is_active", "permissions", "patient_number"]

    def get_roles_display(self, obj: User) -> list[dict[str, str]]:
        label_map = dict(UserRole.choices)
        return [{"code": r, "label": label_map.get(r, r)} for r in obj.all_roles]

    def get_assigned_facilities(self, obj: User) -> list[dict]:
        return obj.get_assigned_facilities_list()

    def get_assigned_facility_ids(self, obj: User) -> list[str]:
        return [f["id"] for f in obj.get_assigned_facilities_list()]

    def get_assignment_label(self, obj: User) -> str:
        return obj.get_assignment_label()

    def get_patient_number(self, obj: User) -> str | None:
        patient_rec = getattr(obj, "patient_record", None)
        return patient_rec.patient_number if patient_rec else None


class LoginRequestSerializer(serializers.Serializer):
    identifier = serializers.CharField(max_length=254)
    password = serializers.CharField(write_only=True, trim_whitespace=False)


class PatientRegistrationSerializer(serializers.Serializer):
    first_name = serializers.CharField(max_length=80)
    last_name = serializers.CharField(max_length=80)
    phone = serializers.CharField(max_length=24)
    email = serializers.EmailField(required=False, allow_blank=True)
    date_of_birth = serializers.DateField()
    gender = serializers.ChoiceField(choices=["female", "male", "prefer_not_to_say"])
    password = serializers.CharField(write_only=True, min_length=8, max_length=128, trim_whitespace=False)
    consent = serializers.BooleanField()

    def validate_phone(self, value: str) -> str:
        normalized = normalize_nigerian_phone(value)
        if not normalized:
            raise serializers.ValidationError(
                "Enter a valid Nigerian phone number (e.g. 0803 123 4567 or +234 803 123 4567)."
            )
        if User.objects.filter(phone=normalized).exists():
            raise serializers.ValidationError(
                "We could not complete registration with those details. If you already have an account, sign in."
            )
        return normalized


class GuidedTourProgressSerializer(serializers.Serializer):
    role = serializers.ChoiceField(choices=UserRole.choices, required=False)
    status = serializers.ChoiceField(
        choices=["not_started", "in_progress", "completed", "skipped"],
        required=True,
    )
    current_step = serializers.IntegerField(min_value=0, max_value=100, required=False, default=0)
    total_steps = serializers.IntegerField(min_value=0, max_value=100, required=False)

    def validate_email(self, value: str) -> str | None:
        cleaned = value.strip().lower()
        if not cleaned:
            return None
        if User.objects.filter(email__iexact=cleaned).exists():
            raise serializers.ValidationError(
                "We could not complete registration with those details. If you already have an account, sign in."
            )
        return cleaned

    def validate_password(self, value: str) -> str:
        try:
            validate_password(value)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(" ".join(exc.messages))
        return value

    def validate_consent(self, value: bool) -> bool:
        if not value:
            raise serializers.ValidationError("You must consent to secure health record storage (NDPA 2023).")
        return value

    def create(self, validated_data):
        # Self-registration strictly assigns `patient` role (never staff roles).
        user = User.objects.create_user(
            email=validated_data.get("email"),
            phone=validated_data["phone"],
            password=validated_data["password"],
            first_name=validated_data["first_name"].strip(),
            last_name=validated_data["last_name"].strip(),
            date_of_birth=validated_data["date_of_birth"],
            gender=validated_data["gender"],
            role=UserRole.PATIENT,
            onboarding_completed=False,
        )

        # Link to default primary facility in Okene so the patient immediately receives an OKN-PHC ID & QR token
        default_phc = (
            Facility.objects.filter(is_active=True, is_referral_destination=False).order_by("name").first()
        )
        if default_phc:
            patient_sex = "female" if validated_data["gender"] == "female" else "male"
            patient = Patient.objects.create(
                portal_user=user,
                primary_facility=default_phc,
                registered_by=user,
                first_name=user.first_name,
                last_name=user.last_name,
                date_of_birth=validated_data["date_of_birth"],
                sex=patient_sex,
                phone=user.phone or "",
                email=user.email or "",
            )
            PatientConsent.objects.create(
                patient=patient,
                consent_type="clinical_record_storage",
                granted=True,
                recorded_by=user,
                notes="Granted during patient portal self-registration (NDPA 2023).",
            )
            PatientConsent.objects.create(
                patient=patient,
                consent_type="sms_and_voice_reminders",
                granted=True,
                recorded_by=user,
            )

        return user


class PatientOnboardingSerializer(serializers.Serializer):
    skip = serializers.BooleanField(required=False, default=False)
    preferred_ward = serializers.CharField(max_length=80, required=False, allow_blank=True, default="")
    emergency_contact_name = serializers.CharField(max_length=120, required=False, allow_blank=True, default="")
    emergency_contact_phone = serializers.CharField(max_length=24, required=False, allow_blank=True, default="")

    def validate_emergency_contact_phone(self, value: str) -> str:
        if not value.strip():
            return ""
        normalized = normalize_nigerian_phone(value)
        if not normalized:
            raise serializers.ValidationError("Enter a valid Nigerian phone number (e.g. 0803 123 4567).")
        return normalized


class GuidedTourProgressSerializer(serializers.Serializer):
    role = serializers.ChoiceField(choices=UserRole.choices, required=False)
    status = serializers.ChoiceField(
        choices=["not_started", "in_progress", "completed", "skipped"],
        required=True,
    )
    current_step = serializers.IntegerField(min_value=0, max_value=100, required=False, default=0)
    total_steps = serializers.IntegerField(min_value=0, max_value=100, required=False)


class StaffProvisionSerializer(serializers.Serializer):
    """Used by System Administrators and PHC Administrators to create authorised staff accounts."""

    first_name = serializers.CharField(max_length=80)
    last_name = serializers.CharField(max_length=80)
    email = serializers.EmailField()
    phone = serializers.CharField(max_length=24, required=False, allow_blank=True, default="")
    role = serializers.ChoiceField(
        choices=[choice for choice in UserRole.choices if choice[0] != UserRole.PATIENT]
    )
    secondary_roles = serializers.ListField(
        child=serializers.ChoiceField(choices=[choice for choice in UserRole.choices if choice[0] != UserRole.PATIENT]),
        required=False,
        default=list,
    )
    facility_id = serializers.UUIDField(required=False, allow_null=True)
    facility_ids = serializers.ListField(child=serializers.UUIDField(), required=False, default=list)
    assignment_scope = serializers.ChoiceField(
        choices=["facility", "multi_facility", "lga_wide"],
        required=False,
        default="facility",
    )
    assigned_lga = serializers.CharField(max_length=80, required=False, allow_blank=True, default="Okene")
    assigned_ward = serializers.CharField(max_length=80, required=False, allow_blank=True, default="")
    can_access_sensitive_clinical = serializers.BooleanField(required=False, default=False)
    password = serializers.CharField(write_only=True, min_length=8)

    def validate_secondary_roles(self, value: list[str]) -> list[str]:
        cleaned = []
        for r in value:
            if r in STAFF_ROLE_VALUES and r not in cleaned:
                cleaned.append(r)
        return cleaned

    def validate_email(self, value: str) -> str:
        clean = value.strip().lower()
        if User.objects.filter(email__iexact=clean).exists():
            raise serializers.ValidationError("A staff account with this email address already exists.")
        return clean

    def validate_phone(self, value: str) -> str | None:
        if not value.strip():
            return None
        normalized = normalize_nigerian_phone(value)
        if not normalized:
            raise serializers.ValidationError("Invalid Nigerian phone number.")
        if User.objects.filter(phone=normalized).exists():
            raise serializers.ValidationError("A user with this phone number already exists.")
        return normalized


class GuidedTourProgressSerializer(serializers.Serializer):
    role = serializers.ChoiceField(choices=UserRole.choices, required=False)
    status = serializers.ChoiceField(
        choices=["not_started", "in_progress", "completed", "skipped"],
        required=True,
    )
    current_step = serializers.IntegerField(min_value=0, max_value=100, required=False, default=0)
    total_steps = serializers.IntegerField(min_value=0, max_value=100, required=False)


class StaffUpdateSerializer(serializers.Serializer):
    """Used by System Administrators and PHC Administrators to update staff profiles, roles, and assignments."""

    first_name = serializers.CharField(max_length=80, required=False)
    last_name = serializers.CharField(max_length=80, required=False)
    email = serializers.EmailField(required=False)
    phone = serializers.CharField(max_length=24, required=False, allow_blank=True, allow_null=True)
    role = serializers.ChoiceField(
        choices=[choice for choice in UserRole.choices if choice[0] != UserRole.PATIENT],
        required=False,
    )
    secondary_roles = serializers.ListField(
        child=serializers.ChoiceField(choices=[choice for choice in UserRole.choices if choice[0] != UserRole.PATIENT]),
        required=False,
    )
    facility_id = serializers.UUIDField(required=False, allow_null=True)
    facility_ids = serializers.ListField(child=serializers.UUIDField(), required=False)
    assignment_scope = serializers.ChoiceField(
        choices=["facility", "multi_facility", "lga_wide"],
        required=False,
    )
    assigned_lga = serializers.CharField(max_length=80, required=False, allow_blank=True)
    assigned_ward = serializers.CharField(max_length=80, required=False, allow_blank=True)
    can_access_sensitive_clinical = serializers.BooleanField(required=False)
    is_active = serializers.BooleanField(required=False)
    password = serializers.CharField(write_only=True, min_length=8, required=False, allow_blank=True)

    def validate_secondary_roles(self, value: list[str]) -> list[str]:
        cleaned = []
        for r in value:
            if r in STAFF_ROLE_VALUES and r not in cleaned:
                cleaned.append(r)
        return cleaned

    def validate_phone(self, value: str | None) -> str | None:
        if value is None or not str(value).strip():
            return None
        normalized = normalize_nigerian_phone(str(value))
        if not normalized:
            raise serializers.ValidationError("Invalid Nigerian phone number.")
        return normalized


class GuidedTourProgressSerializer(serializers.Serializer):
    role = serializers.ChoiceField(choices=UserRole.choices, required=False)
    status = serializers.ChoiceField(
        choices=["not_started", "in_progress", "completed", "skipped"],
        required=True,
    )
    current_step = serializers.IntegerField(min_value=0, max_value=100, required=False, default=0)
    total_steps = serializers.IntegerField(min_value=0, max_value=100, required=False)
