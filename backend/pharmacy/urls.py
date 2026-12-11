from django.urls import path
from .views import (
    DispensePrescriptionView,
    DrugListCreateView,
    InventoryBatchListAndReceiveView,
    PharmacyPredictiveReportView,
    PrescriptionQueueView,
    StockAdjustmentView,
    SupplierListCreateView,
)

urlpatterns = [
    path("drugs/", DrugListCreateView.as_view(), name="pharmacy-drug-list-create"),
    path("suppliers/", SupplierListCreateView.as_view(), name="pharmacy-supplier-list-create"),
    path("inventory/", InventoryBatchListAndReceiveView.as_view(), name="pharmacy-inventory"),
    path("inventory/<uuid:batch_id>/adjust/", StockAdjustmentView.as_view(), name="pharmacy-inventory-adjust"),
    path("prescriptions/", PrescriptionQueueView.as_view(), name="pharmacy-prescriptions"),
    path("prescriptions/dispense/", DispensePrescriptionView.as_view(), name="pharmacy-dispense"),
    path("reports/", PharmacyPredictiveReportView.as_view(), name="pharmacy-reports"),
]
