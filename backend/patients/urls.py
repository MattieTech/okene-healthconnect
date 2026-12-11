from django.urls import path
from .views import (
    DuplicateCheckView,
    MyPatientPortalRecordView,
    PatientAllergyCreateView,
    PatientContactCreateView,
    PatientDetailAndUpdateView,
    PatientListAndRegisterView,
    PatientMedicalHistoryCreateView,
    PatientQRLookupView,
)

urlpatterns = [
    path("", PatientListAndRegisterView.as_view(), name="patient-list-register"),
    path("check-duplicates/", DuplicateCheckView.as_view(), name="patient-check-duplicates"),
    path("my-record/", MyPatientPortalRecordView.as_view(), name="patient-my-record"),
    path("by-qr/<uuid:qr_token>/", PatientQRLookupView.as_view(), name="patient-qr-lookup"),
    path("<uuid:pk>/", PatientDetailAndUpdateView.as_view(), name="patient-detail-update"),
    path("<uuid:pk>/allergies/", PatientAllergyCreateView.as_view(), name="patient-allergy-create"),
    path("<uuid:pk>/medical-history/", PatientMedicalHistoryCreateView.as_view(), name="patient-history-create"),
    path("<uuid:pk>/contacts/", PatientContactCreateView.as_view(), name="patient-contact-create"),
]
