from django.urls import path
from .views import (
    ChronicMonitoringView,
    DiseaseRegisterView,
    EssentialDrugFormularyView,
    VisitDetailView,
    VisitListAndCreateView,
    VitalSignListAndCreateView,
)
from .telehealth_views import (
    IncomingCallsAPIView,
    TelehealthAttachmentDownloadView,
    TelehealthCallDetailSignalView,
    TelehealthCallListCreateView,
    TelehealthMessageListCreateView,
    TelehealthSessionListCreateView,
)

urlpatterns = [
    path("visits/", VisitListAndCreateView.as_view(), name="consultation-visit-list-create"),
    path("visits/<uuid:pk>/", VisitDetailView.as_view(), name="consultation-visit-detail"),
    path("vitals/", VitalSignListAndCreateView.as_view(), name="consultation-vitals"),
    path("disease-register/", DiseaseRegisterView.as_view(), name="disease-register"),
    path("chronic-monitoring/<uuid:patient_id>/", ChronicMonitoringView.as_view(), name="chronic-monitoring"),
    path("drugs/", EssentialDrugFormularyView.as_view(), name="essential-drug-formulary"),
    path("telehealth/", TelehealthSessionListCreateView.as_view(), name="telehealth-sessions"),
    path("telehealth/incoming-calls/", IncomingCallsAPIView.as_view(), name="telehealth-incoming-calls"),
    path("telehealth/<uuid:visit_id>/messages/", TelehealthMessageListCreateView.as_view(), name="telehealth-messages"),
    path(
        "telehealth/<uuid:visit_id>/attachments/<uuid:message_id>/",
        TelehealthAttachmentDownloadView.as_view(),
        name="telehealth-attachment-download",
    ),
    path("telehealth/<uuid:visit_id>/calls/", TelehealthCallListCreateView.as_view(), name="telehealth-calls"),
    path(
        "telehealth/<uuid:visit_id>/calls/<uuid:call_id>/",
        TelehealthCallDetailSignalView.as_view(),
        name="telehealth-call-detail",
    ),
    path(
        "telehealth/<uuid:visit_id>/calls/<uuid:call_id>/signal/",
        TelehealthCallDetailSignalView.as_view(),
        name="telehealth-call-signal",
    ),
]
