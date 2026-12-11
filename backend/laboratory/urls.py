from django.urls import path
from .views import LabRequestListAndCreateView, LabResultRecordView, LabStatusUpdateView

urlpatterns = [
    path("requests/", LabRequestListAndCreateView.as_view(), name="lab-request-list-create"),
    path("requests/<uuid:pk>/status/", LabStatusUpdateView.as_view(), name="lab-request-status"),
    path("requests/<uuid:pk>/result/", LabResultRecordView.as_view(), name="lab-result-record"),
]
