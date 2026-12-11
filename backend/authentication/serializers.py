from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers
from facilities.models import Facility
from patients.models import Patient, PatientConsent
from .models import User, UserRole, normalize_nigerian_phone


class UserProfileSerializer(serializers.ModelSerializer):
    role_label = serializers.CharField(source="get_role_display", read_only=True)
    facility_name = serializers.CharField(source="facility.name", read_only=True, default=None)
    facility_code = serializers.CharField(source="facility.code", read_only=True, default=None)
    facility_ward = serializers.CharField(source="facility.ward", read_only=True, default=None)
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
            "facility",
            "facility_name",
            "facility_code",
            "facility_ward",
            "assigned_ward",
            "preferred_ward",
            "date_of_birth",
            "gender",
            "emergency_contact_name",
            "emergency_contact_phone",
            "can_access_sensitive_clinical",
            "mfa_enabled",
            "onboarding_completed",
            "is_active",
            "permissions",
            "patient_number",
        ]
        read_only_fields = ["id", "role", "facility", "is_active", "permissions", "patient_number"]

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


class StaffProvisionSerializer(serializers.Serializer):
    """Used by System Administrators and PHC Administrators to create authorised staff accounts."""

    first_name = serializers.CharField(max_length=80)
    last_name = serializers.CharField(max_length=80)
    email = serializers.EmailField()
    phone = serializers.CharField(max_length=24, required=False, allow_blank=True, default="")
    role = serializers.ChoiceField(
        choices=[choice for choice in UserRole.choices if choice[0] != UserRole.PATIENT]
    )
    facility_id = serializers.UUIDField(required=False, allow_null=True)
    assigned_ward = serializers.CharField(max_length=80, required=False, allow_blank=True, default="")
    can_access_sensitive_clinical = serializers.BooleanField(required=False, default=False)
    password = serializers.CharField(write_only=True, min_length=8)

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
