from django.urls import path
from notifications.views import (
    HealthEducationListAndCreateView,
    NotificationInboxView,
    NotificationMarkAllReadView,
    NotificationMarkReadView,
    NotificationPreferenceView,
    NotificationRetryView,
    NotificationSendView,
    PatientFeedbackListAndCreateView,
    PushSubscribeView,
    PushVapidKeyView,
)

urlpatterns = [
    path("education/", HealthEducationListAndCreateView.as_view(), name="health-education"),
    path("inbox/", NotificationInboxView.as_view(), name="notification-inbox"),
    path("inbox/mark-all-read/", NotificationMarkAllReadView.as_view(), name="notification-mark-all-read"),
    path("send/", NotificationSendView.as_view(), name="notification-send"),
    path("inbox/<uuid:pk>/read/", NotificationMarkReadView.as_view(), name="notification-read"),
    path("inbox/<uuid:pk>/retry/", NotificationRetryView.as_view(), name="notification-retry"),
    path("preferences/", NotificationPreferenceView.as_view(), name="notification-preferences"),
    path("push-vapid-key/", PushVapidKeyView.as_view(), name="push-vapid-key"),
    path("push-subscribe/", PushSubscribeView.as_view(), name="push-subscribe"),
    path("feedback/", PatientFeedbackListAndCreateView.as_view(), name="patient-feedback"),
]
