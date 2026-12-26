from django.contrib import admin

from inventory.models import Category, Product


@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ("id", "name", "created_at")
    search_fields = ("name",)


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "name",
        "category",
        "barcode",
        "cost_price",
        "selling_price",
        "stock_quantity",
        "low_stock_threshold",
        "is_active",
        "updated_at",
    )
    list_filter = ("category", "is_active")
    search_fields = ("name", "barcode", "category__name")
