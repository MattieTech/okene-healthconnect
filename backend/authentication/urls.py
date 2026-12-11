from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView
from .views import (
    CurrentUserProfileView,
    LogoutView,
    PasswordRecoveryRequestView,
    PatientOnboardingView,
    PatientOrGeneralLoginView,
    PatientRegisterView,
    StaffDirectoryAndProvisionView,
    StaffLoginView,
    UpdatePasswordView,
)

urlpatterns = [
    path("login/", PatientOrGeneralLoginView.as_view(), name="auth-login"),
    path("staff/login/", StaffLoginView.as_view(), name="auth-staff-login"),
    path("register/patient/", PatientRegisterView.as_view(), name="auth-patient-register"),
    path("onboarding/", PatientOnboardingView.as_view(), name="auth-patient-onboarding"),
    path("refresh/", TokenRefreshView.as_view(), name="auth-token-refresh"),
    path("logout/", LogoutView.as_view(), name="auth-logout"),
    path("me/", CurrentUserProfileView.as_view(), name="auth-me"),
    path("password-recovery/", PasswordRecoveryRequestView.as_view(), name="auth-password-recovery"),
    path("password-update/", UpdatePasswordView.as_view(), name="auth-password-update"),
    path("staff-accounts/", StaffDirectoryAndProvisionView.as_view(), name="auth-staff-accounts"),
]
