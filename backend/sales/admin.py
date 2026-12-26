from django.contrib import admin

from sales.models import Sale, SaleItem


@admin.register(Sale)
class SaleAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "sale_type",
        "total_amount",
        "amount_received",
        "change_amount",
        "customer_name",
        "is_paid",
        "paid_at",
        "created_at",
    )
    list_filter = ("sale_type", "is_paid", "created_at")
    search_fields = ("customer_name", "note")


@admin.register(SaleItem)
class SaleItemAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "sale",
        "product",
        "quantity",
        "unit_cost",
        "unit_price",
        "subtotal",
    )
    list_filter = ("sale__sale_type",)
    search_fields = ("product__name", "product__barcode", "sale__customer_name")
