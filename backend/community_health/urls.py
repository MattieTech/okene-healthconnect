from django.urls import path
from community_health.views import (
    HouseholdListAndCreateView,
    HouseholdVisitListAndCreateView,
    OutreachCompleteView,
    OutreachListAndCreateView,
)

urlpatterns = [
    path("households/", HouseholdListAndCreateView.as_view(), name="community-households"),
    path("outreaches/", OutreachListAndCreateView.as_view(), name="community-outreaches"),
    path("outreaches/<uuid:pk>/complete/", OutreachCompleteView.as_view(), name="community-outreach-complete"),
    path("visits/", HouseholdVisitListAndCreateView.as_view(), name="community-visits"),
]
