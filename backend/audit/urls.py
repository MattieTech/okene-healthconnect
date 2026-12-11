from django.urls import path
from .views import AuditChainVerifyView, AuditLogListView

urlpatterns = [
    path("logs/", AuditLogListView.as_view(), name="audit-log-list"),
    path("verify/", AuditChainVerifyView.as_view(), name="audit-chain-verify"),
]
