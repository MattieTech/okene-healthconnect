from django.urls import path
from .views import (
    ANCEpisodeListAndCreateView,
    ANCVisitCreateView,
    FamilyPlanningListCreateView,
    PostnatalVisitListCreateView,
    RecordDeliveryOutcomeView,
)

urlpatterns = [
    path("episodes/", ANCEpisodeListAndCreateView.as_view(), name="anc-episode-list-create"),
    path("episodes/<uuid:pk>/visits/", ANCVisitCreateView.as_view(), name="anc-visit-create"),
    path("episodes/<uuid:pk>/delivery/", RecordDeliveryOutcomeView.as_view(), name="anc-delivery-record"),
    path("postnatal/", PostnatalVisitListCreateView.as_view(), name="postnatal-list-create"),
    path("family-planning/", FamilyPlanningListCreateView.as_view(), name="family-planning-list-create"),
]
