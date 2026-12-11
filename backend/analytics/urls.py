from django.urls import path
from .operational_views import OperationalAndNhmisReportView
from .views import WorkspaceOverviewAPIView

urlpatterns = [
    path("workspace-overview/", WorkspaceOverviewAPIView.as_view(), name="workspace-overview"),
    path("operational-report/", OperationalAndNhmisReportView.as_view(), name="operational-report"),
]
