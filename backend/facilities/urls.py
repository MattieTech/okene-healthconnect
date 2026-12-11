from django.urls import path
from .views import FacilityDetailUpdateView, FacilityListView, ServiceCatalogueListView

urlpatterns = [
    path("", FacilityListView.as_view(), name="facility-list"),
    path("services/", ServiceCatalogueListView.as_view(), name="service-catalogue-list"),
    path("<uuid:pk>/", FacilityDetailUpdateView.as_view(), name="facility-detail"),
]
