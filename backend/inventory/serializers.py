from decimal import Decimal

from rest_framework import serializers

from inventory.models import Category, Product


class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = ("id", "name", "created_at")
        read_only_fields = ("id", "created_at")


class ProductSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source="category.name", read_only=True)

    class Meta:
        model = Product
        fields = (
            "id",
            "name",
            "category",
            "category_name",
            "barcode",
            "image_url",
            "cost_price",
            "selling_price",
            "stock_quantity",
            "low_stock_threshold",
            "is_active",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("id", "category_name", "is_active", "created_at", "updated_at")
        extra_kwargs = {
            "stock_quantity": {"required": True},
        }

    def validate_barcode(self, value):
        if value is not None:
            value = value.strip()
            if not value:
                return None
        return value

    def validate_selling_price(self, value):
        if value < Decimal("0.00"):
            raise serializers.ValidationError("Selling price cannot be negative.")
        return value

    def validate_cost_price(self, value):
        if value is not None and value < Decimal("0.00"):
            raise serializers.ValidationError("Cost price cannot be negative.")
        return value

    def validate_stock_quantity(self, value):
        if value < 0:
            raise serializers.ValidationError("Stock quantity cannot be negative.")
        return value

    def validate_low_stock_threshold(self, value):
        if value < 0:
            raise serializers.ValidationError("Low stock threshold cannot be negative.")
        return value


class RestockSerializer(serializers.Serializer):
    quantity = serializers.IntegerField(min_value=1)
