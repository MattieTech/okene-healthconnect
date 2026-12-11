from django.urls import path
from .views import (
    ChronicMonitoringView,
    DiseaseRegisterView,
    EssentialDrugFormularyView,
    VisitDetailView,
    VisitListAndCreateView,
    VitalSignListAndCreateView,
)

urlpatterns = [
    path("visits/", VisitListAndCreateView.as_view(), name="consultation-visit-list-create"),
    path("visits/<uuid:pk>/", VisitDetailView.as_view(), name="consultation-visit-detail"),
    path("vitals/", VitalSignListAndCreateView.as_view(), name="consultation-vitals"),
    path("disease-register/", DiseaseRegisterView.as_view(), name="disease-register"),
    path("chronic-monitoring/<uuid:patient_id>/", ChronicMonitoringView.as_view(), name="chronic-monitoring"),
    path("drugs/", EssentialDrugFormularyView.as_view(), name="essential-drug-formulary"),
]
