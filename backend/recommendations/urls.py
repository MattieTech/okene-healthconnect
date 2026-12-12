from django.urls import path
from recommendations.views import (
    AlertListView,
    AlertReviewView,
    EvaluateRulesView,
    FollowUpTaskDetailView,
    FollowUpTaskListCreateView,
    MlReadinessView,
    RuleListView,
    RuleUpdateView,
)

urlpatterns = [
    path("rules/", RuleListView.as_view(), name="recommendation-rules"),
    path("rules/<str:code>/", RuleUpdateView.as_view(), name="recommendation-rule-update"),
    path("alerts/", AlertListView.as_view(), name="preventive-alerts"),
    path("alerts/<uuid:pk>/review/", AlertReviewView.as_view(), name="preventive-alert-review"),
    path("evaluate/", EvaluateRulesView.as_view(), name="preventive-evaluate"),
    path("ml-readiness/", MlReadinessView.as_view(), name="ml-readiness"),
    path("followups/", FollowUpTaskListCreateView.as_view(), name="followup-list-create"),
    path("followups/<uuid:pk>/", FollowUpTaskDetailView.as_view(), name="followup-detail"),
]
