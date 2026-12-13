from datetime import timedelta

from django.utils import timezone
from rest_framework_simplejwt.authentication import JWTAuthentication
from rest_framework_simplejwt.exceptions import InvalidToken, TokenError

ACCESS_COOKIE_NAME = "ohc_access_token"


def _touch_user_presence(user) -> None:
    if not user or not getattr(user, "is_authenticated", False):
        return
    now = timezone.now()
    last = getattr(user, "last_active_at", None)
    if last is None or (now - last) > timedelta(seconds=20):
        type(user).objects.filter(pk=user.pk).update(last_active_at=now)
        user.last_active_at = now


def _validate_active_token_user(user, validated_token) -> None:
    if not user or not getattr(user, "is_active", False):
        raise InvalidToken("This account has been deactivated.")
    token_tv = validated_token.get("tv")
    if token_tv is not None and int(token_tv) != int(getattr(user, "token_version", 1)):
        raise InvalidToken("Session invalidated. Please sign in again.")


class CookieOrHeaderJWTAuthentication(JWTAuthentication):
    """
    Supports both standard `Authorization: Bearer <token>` headers (for Next.js Server Actions,
    SSR, and external health integrations) and HttpOnly `ohc_access_token` cookies.
    """

    def authenticate(self, request):
        header = self.get_header(request)
        if header is not None:
            result = super().authenticate(request)
            if result is not None:
                _validate_active_token_user(result[0], result[1])
                _touch_user_presence(result[0])
            return result

        raw_token = request.COOKIES.get(ACCESS_COOKIE_NAME)
        if not raw_token:
            return None

        try:
            validated_token = self.get_validated_token(raw_token)
            user = self.get_user(validated_token)
            _validate_active_token_user(user, validated_token)
            _touch_user_presence(user)
            return user, validated_token
        except (InvalidToken, TokenError):
            return None
