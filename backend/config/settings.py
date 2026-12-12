"""
Django settings for Okene HealthConnect PHC Service Delivery System.
Aligned with HOD Software Development Guide Sections 3.1, 6, 7, 8, and 14.
"""
from datetime import timedelta
import os
from pathlib import Path

import dj_database_url
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")

SECRET_KEY = os.getenv(
    "DJANGO_SECRET_KEY",
    "dev-only-okene-healthconnect-phc-sds-secret-key-change-in-production-2026",
)

DEBUG = os.getenv("DJANGO_DEBUG", "True").lower() in ("1", "true", "yes")

ALLOWED_HOSTS = [
    h.strip()
    for h in os.getenv("DJANGO_ALLOWED_HOSTS", "localhost,127.0.0.1,testserver").split(",")
    if h.strip()
]

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    # Third-party
    "rest_framework",
    "rest_framework_simplejwt",
    "drf_spectacular",
    "corsheaders",
    # Okene HealthConnect Modular Apps (HOD Section 14)
    "facilities",
    "authentication",
    "audit",
    "community_health",
    "patients",
    "appointments",
    "consultations",
    "maternal_health",
    "child_health",
    "immunisation",
    "disease_management",
    "pharmacy",
    "laboratory",
    "referrals",
    "notifications",
    "recommendations",
    "analytics",
]

MIDDLEWARE = [
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.security.SecurityMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "config.wsgi.application"
ASGI_APPLICATION = "config.asgi.application"

# Dual-mode Database: PostgreSQL / Supabase via DATABASE_URL when configured,
# or zero-config local db.sqlite3 for offline development and academic demonstrations.
DATABASE_URL = os.getenv("DATABASE_URL", "").strip()
if DATABASE_URL:
    _is_supabase = "supabase.co" in DATABASE_URL or "supabase.com" in DATABASE_URL
    _is_pooler = "pooler.supabase.com" in DATABASE_URL or ":6543/" in DATABASE_URL
    DATABASES = {
        "default": dj_database_url.parse(
            DATABASE_URL,
            conn_max_age=0 if _is_pooler else 600,
            ssl_require=_is_supabase,
        )
    }
    if _is_pooler:
        DATABASES["default"]["DISABLE_SERVER_SIDE_CURSORS"] = True
else:
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.sqlite3",
            "NAME": BASE_DIR / "db.sqlite3",
        }
    }

AUTH_USER_MODEL = "authentication.User"

AUTHENTICATION_BACKENDS = [
    "authentication.backends.EmailOrPhoneAuthBackend",
    "django.contrib.auth.backends.ModelBackend",
]

# HOD Section 8.1: Argon2id primary password hashing algorithm
import sys as _sys

PASSWORD_HASHERS = [
    "config.hashers.TestArgon2PasswordHasher"
    if "test" in _sys.argv
    else "django.contrib.auth.hashers.Argon2PasswordHasher",
    "django.contrib.auth.hashers.PBKDF2PasswordHasher",
]

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator", "OPTIONS": {"min_length": 8}},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
]

LANGUAGE_CODE = "en-us"
TIME_ZONE = "Africa/Lagos"
USE_I18N = True
USE_TZ = True

STATIC_URL = "static/"
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

# CORS & Cookie Security
_raw_cors = os.getenv(
    "CORS_ALLOWED_ORIGINS",
    "http://localhost:3000,http://127.0.0.1:3000,https://okenehealthconnect.vercel.app",
)
CORS_ALLOWED_ORIGINS = list(
    dict.fromkeys(
        [o.strip() for o in _raw_cors.split(",") if o.strip()]
        + ["https://okenehealthconnect.vercel.app"]
    )
)
CSRF_TRUSTED_ORIGINS = list(
    dict.fromkeys(
        [o for o in CORS_ALLOWED_ORIGINS if o.startswith("https://")]
        + ["https://okenehealthconnect.vercel.app", "https://okene-healthconnect-ojnh.vercel.app"]
    )
)
CORS_ALLOW_CREDENTIALS = True

# Inactivity & JWT Session Lifetimes (HOD Section 8.2)
INACTIVITY_TIMEOUT_MINUTES = int(os.getenv("INACTIVITY_TIMEOUT_MINUTES", "15"))

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": (
        "authentication.jwt_auth.CookieOrHeaderJWTAuthentication",
    ),
    "DEFAULT_PERMISSION_CLASSES": (
        "rest_framework.permissions.IsAuthenticated",
    ),
    "DEFAULT_SCHEMA_CLASS": "drf_spectacular.openapi.AutoSchema",
    "DEFAULT_THROTTLE_RATES": {
        "auth_login": "1000/min" if "test" in _sys.argv else "20/min",
        "password_recovery": "1000/min" if "test" in _sys.argv else "10/min",
    },
}

MEDIA_ROOT = BASE_DIR / "private_media"
MEDIA_URL = "/private-media/"

SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(hours=2),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=7),
    "ROTATE_REFRESH_TOKENS": True,
    "UPDATE_LAST_LOGIN": True,
    "USER_ID_FIELD": "id",
    "USER_ID_CLAIM": "user_id",
}

SPECTACULAR_SETTINGS = {
    "TITLE": "Okene HealthConnect — Primary Healthcare Service Delivery API",
    "DESCRIPTION": (
        "Documented REST API for Primary Healthcare Centres in Okene LGA, Kogi State. "
        "Implements 10-role RBAC, facility-scoped EHR, maternal & child health, FEFO inventory, "
        "electronic referrals, rule-based preventive recommendations, and SHA-256 tamper-evident auditing."
    ),
    "VERSION": "1.0.0",
    "SERVE_INCLUDE_SCHEMA": False,
}

STATIC_ROOT = BASE_DIR / "staticfiles"

# Production HTTPS Hardening (enable DJANGO_HTTPS_ENABLED=True behind TLS / Render / Nginx)
HTTPS_ENABLED = os.getenv("DJANGO_HTTPS_ENABLED", "False").lower() == "true"
if HTTPS_ENABLED:
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
    SECURE_SSL_REDIRECT = True
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True
    SECURE_HSTS_SECONDS = 31536000
    SECURE_HSTS_INCLUDE_SUBDOMAINS = True
    SECURE_HSTS_PRELOAD = True
    SECURE_CONTENT_TYPE_NOSNIFF = True
    X_FRAME_OPTIONS = "SAMEORIGIN"

# SMTP Email Configuration (falls back to console backend when EMAIL_HOST is unset)
EMAIL_HOST = os.getenv("EMAIL_HOST", "").strip()
EMAIL_BACKEND = (
    "django.core.mail.backends.smtp.EmailBackend"
    if EMAIL_HOST
    else "django.core.mail.backends.console.EmailBackend"
)
EMAIL_PORT = int(os.getenv("EMAIL_PORT", "587"))
EMAIL_USE_TLS = os.getenv("EMAIL_USE_TLS", "True").lower() in ("1", "true", "yes")
EMAIL_HOST_USER = os.getenv("EMAIL_HOST_USER", "").strip()
EMAIL_HOST_PASSWORD = os.getenv("EMAIL_HOST_PASSWORD", "").strip()
DEFAULT_FROM_EMAIL = os.getenv("DEFAULT_FROM_EMAIL", "Okene HealthConnect <no-reply@okenehealth.ng>").strip()
