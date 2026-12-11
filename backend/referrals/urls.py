from django.urls import path
from .views import CounterReferralCreateView, ReferralListAndCreateView, ReferralStatusUpdateView

urlpatterns = [
    path("", ReferralListAndCreateView.as_view(), name="referral-list-create"),
    path("<uuid:pk>/status/", ReferralStatusUpdateView.as_view(), name="referral-status-update"),
    path("<uuid:pk>/counter-referral/", CounterReferralCreateView.as_view(), name="counter-referral-create"),
]
