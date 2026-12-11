from rest_framework_simplejwt.authentication import JWTAuthentication
from rest_framework_simplejwt.exceptions import InvalidToken, TokenError

ACCESS_COOKIE_NAME = "ohc_access_token"


class CookieOrHeaderJWTAuthentication(JWTAuthentication):
    """
    Supports both standard `Authorization: Bearer <token>` headers (for Next.js Server Actions,
    SSR, and external health integrations) and HttpOnly `ohc_access_token` cookies.
    """

    def authenticate(self, request):
        header = self.get_header(request)
        if header is not None:
            return super().authenticate(request)

        raw_token = request.COOKIES.get(ACCESS_COOKIE_NAME)
        if not raw_token:
            return None

        try:
            validated_token = self.get_validated_token(raw_token)
            return self.get_user(validated_token), validated_token
        except (InvalidToken, TokenError):
            return None
