from django.contrib import admin
from django.http import JsonResponse
from django.urls import include, path
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView


def api_health_view(_request):
    return JsonResponse(
        {
            "service": "Okene HealthConnect PHC-SDS API",
            "status": "operational",
            "version": "1.0.0",
        }
    )


urlpatterns = [
    path("django-admin/", admin.site.urls),
    path("api/v1/health/", api_health_view, name="api-health"),
    path("api/v1/auth/", include("authentication.urls")),
    path("api/v1/facilities/", include("facilities.urls")),
    path("api/v1/patients/", include("patients.urls")),
    path("api/v1/appointments/", include("appointments.urls")),
    path("api/v1/consultations/", include("consultations.urls")),
    path("api/v1/maternal/", include("maternal_health.urls")),
    path("api/v1/immunisation/", include("immunisation.urls")),
    path("api/v1/pharmacy/", include("pharmacy.urls")),
    path("api/v1/laboratory/", include("laboratory.urls")),
    path("api/v1/referrals/", include("referrals.urls")),
    path("api/v1/community/", include("community_health.urls")),
    path("api/v1/notifications/", include("notifications.urls")),
    path("api/v1/audit/", include("audit.urls")),
    path("api/v1/analytics/", include("analytics.urls")),
    path("api/v1/recommendations/", include("recommendations.urls")),
    # Documented OpenAPI 3.0 Schema & Swagger UI (HOD Section 3.1, page 7)
    path("api/schema/", SpectacularAPIView.as_view(), name="openapi-schema"),
    path("api/docs/", SpectacularSwaggerView.as_view(url_name="openapi-schema"), name="swagger-ui"),
]
