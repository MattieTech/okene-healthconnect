from django.urls import path
from notifications.views import (
    HealthEducationListAndCreateView,
    NotificationInboxView,
    NotificationMarkReadView,
    NotificationSendView,
    PatientFeedbackListAndCreateView,
)

urlpatterns = [
    path("education/", HealthEducationListAndCreateView.as_view(), name="health-education"),
    path("inbox/", NotificationInboxView.as_view(), name="notification-inbox"),
    path("send/", NotificationSendView.as_view(), name="notification-send"),
    path("inbox/<uuid:pk>/read/", NotificationMarkReadView.as_view(), name="notification-read"),
    path("feedback/", PatientFeedbackListAndCreateView.as_view(), name="patient-feedback"),
]
