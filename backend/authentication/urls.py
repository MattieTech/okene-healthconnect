from django.urls import path
from .views import (
    ActiveUserTokenRefreshView,
    CurrentUserProfileView,
    GuidedTourProgressView,
    LogoutView,
    PasswordRecoveryRequestView,
    PasswordRecoveryVerifyOtpView,
    PatientOnboardingView,
    PatientOrGeneralLoginView,
    PatientRegisterView,
    PresenceHeartbeatView,
    StaffAccountDetailView,
    StaffDirectoryAndProvisionView,
    StaffAccountToggleActiveView,
    StaffLoginView,
    UpdatePasswordView,
)
from .offline_views import (
    OfflineBatchSyncView,
    OfflineDeviceListAndRegisterView,
    OfflineDeviceRevokeView,
)

urlpatterns = [
    path("login/", PatientOrGeneralLoginView.as_view(), name="auth-login"),
    path("staff/login/", StaffLoginView.as_view(), name="auth-staff-login"),
    path("register/patient/", PatientRegisterView.as_view(), name="auth-patient-register"),
    path("onboarding/", PatientOnboardingView.as_view(), name="auth-patient-onboarding"),
    path("refresh/", ActiveUserTokenRefreshView.as_view(), name="auth-token-refresh"),
    path("logout/", LogoutView.as_view(), name="auth-logout"),
    path("presence/", PresenceHeartbeatView.as_view(), name="auth-presence"),
    path("me/", CurrentUserProfileView.as_view(), name="auth-me"),
    path("guided-tour/", GuidedTourProgressView.as_view(), name="auth-guided-tour"),
    path("password-recovery/", PasswordRecoveryRequestView.as_view(), name="auth-password-recovery"),
    path("password-recovery/verify/", PasswordRecoveryVerifyOtpView.as_view(), name="auth-password-recovery-verify"),
    path("password-update/", UpdatePasswordView.as_view(), name="auth-password-update"),
    path("staff-accounts/", StaffDirectoryAndProvisionView.as_view(), name="auth-staff-accounts"),
    path("staff-accounts/<uuid:pk>/", StaffAccountDetailView.as_view(), name="auth-staff-detail"),
    path("staff-accounts/<uuid:pk>/toggle-active/", StaffAccountToggleActiveView.as_view(), name="auth-staff-toggle-active"),
    path("offline-devices/", OfflineDeviceListAndRegisterView.as_view(), name="auth-offline-devices"),
    path("offline-devices/<uuid:pk>/revoke/", OfflineDeviceRevokeView.as_view(), name="auth-offline-device-revoke"),
    path("offline-sync/", OfflineBatchSyncView.as_view(), name="auth-offline-sync"),
]
