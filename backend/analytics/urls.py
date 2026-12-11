from django.urls import path
from .views import WorkspaceOverviewAPIView

urlpatterns = [
    path("workspace-overview/", WorkspaceOverviewAPIView.as_view(), name="workspace-overview"),
]
