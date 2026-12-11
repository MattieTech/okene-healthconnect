from django.urls import path
from .views import (
    AdministerVaccineView,
    ChildRegisterAndListView,
    DefaulterListAndSweepView,
    GrowthMeasurementListCreateView,
    ResolveDefaulterTaskView,
    VaccineScheduleListView,
)

urlpatterns = [
    path("schedules/", VaccineScheduleListView.as_view(), name="vaccine-schedule-list"),
    path("children/", ChildRegisterAndListView.as_view(), name="child-register-list"),
    path("records/<uuid:pk>/administer/", AdministerVaccineView.as_view(), name="vaccine-administer"),
    path("growth/", GrowthMeasurementListCreateView.as_view(), name="child-growth-list-create"),
    path("defaulters/", DefaulterListAndSweepView.as_view(), name="immunisation-defaulters"),
    path("defaulters/<uuid:task_id>/resolve/", ResolveDefaulterTaskView.as_view(), name="defaulter-task-resolve"),
]
