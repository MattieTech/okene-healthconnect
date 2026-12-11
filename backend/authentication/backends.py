from django.contrib.auth.backends import BaseBackend
from .models import User, normalize_nigerian_phone


class EmailOrPhoneAuthBackend(BaseBackend):
    """Authenticates a user by normalized email address OR Nigerian E.164 phone number."""

    def authenticate(self, request, username: str | None = None, password: str | None = None, **kwargs):
        identifier = (username or kwargs.get("identifier") or kwargs.get("email") or "").strip()
        if not identifier or not password:
            return None

        user = None
        if "@" in identifier:
            user = User.objects.select_related("facility").filter(email__iexact=identifier.lower()).first()
        else:
            normalized_phone = normalize_nigerian_phone(identifier)
            if normalized_phone:
                user = User.objects.select_related("facility").filter(phone=normalized_phone).first()

        if user is None:
            return None

        if user.check_password(password):
            if user.failed_login_attempts != 0:
                user.failed_login_attempts = 0
                user.save(update_fields=["failed_login_attempts"])
            return user

        user.failed_login_attempts = min(user.failed_login_attempts + 1, 50)
        user.save(update_fields=["failed_login_attempts"])
        return None

    def get_user(self, user_id):
        return User.objects.select_related("facility").filter(pk=user_id).first()
