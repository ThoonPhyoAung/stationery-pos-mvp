from django.urls import path

from sales.views import CheckoutView, MarkSalePaidView, SaleListView, SalesReportView

urlpatterns = [
    path("", SaleListView.as_view(), name="sale-list"),
    path("checkout/", CheckoutView.as_view(), name="sale-checkout"),
    path("<int:pk>/mark-paid/", MarkSalePaidView.as_view(), name="sale-mark-paid"),
    path("report/", SalesReportView.as_view(), name="sale-report"),
]
