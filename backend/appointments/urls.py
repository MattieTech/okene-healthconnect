from django.urls import path
from .views import (
    AppointmentCheckInView,
    AppointmentListAndBookView,
    AppointmentTriageView,
    CancelAppointmentView,
    CompleteConsultationView,
    ProcessMissedAppointmentsView,
    PublicAndStaffQueueBoardView,
    RescheduleAppointmentView,
    StartConsultationView,
    AppointmentVoiceRecordingView,
)

urlpatterns = [
    path("", AppointmentListAndBookView.as_view(), name="appointment-list-book"),
    path("queue-board/", PublicAndStaffQueueBoardView.as_view(), name="appointment-queue-board"),
    path("process-missed/", ProcessMissedAppointmentsView.as_view(), name="appointment-process-missed"),
    path("<uuid:pk>/check-in/", AppointmentCheckInView.as_view(), name="appointment-check-in"),
    path("<uuid:pk>/triage/", AppointmentTriageView.as_view(), name="appointment-triage"),
    path("<uuid:pk>/start-consultation/", StartConsultationView.as_view(), name="appointment-start-consultation"),
    path("<uuid:pk>/complete/", CompleteConsultationView.as_view(), name="appointment-complete"),
    path("<uuid:pk>/reschedule/", RescheduleAppointmentView.as_view(), name="appointment-reschedule"),
    path("<uuid:pk>/cancel/", CancelAppointmentView.as_view(), name="appointment-cancel"),
    path("<uuid:pk>/voice-recording/", AppointmentVoiceRecordingView.as_view(), name="appointment-voice-recording"),
]
