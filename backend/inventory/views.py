from django.db.models import F, Q
from django.utils import timezone
from rest_framework import generics, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from inventory.models import Category, Product
from inventory.serializers import CategorySerializer, ProductSerializer, RestockSerializer


class CategoryListCreateView(generics.ListCreateAPIView):
    queryset = Category.objects.all()
    serializer_class = CategorySerializer


class ProductViewSet(viewsets.ModelViewSet):
    serializer_class = ProductSerializer
    http_method_names = ["get", "post", "patch", "delete", "head", "options"]

    def get_queryset(self):
        queryset = Product.objects.select_related("category")
        params = self.request.query_params

        if params.get("include_inactive", "").lower() != "true":
            queryset = queryset.filter(is_active=True)

        search = params.get("search", "").strip()
        if search:
            queryset = queryset.filter(Q(name__icontains=search) | Q(barcode__exact=search))

        category_id = params.get("category", "").strip()
        if category_id:
            if category_id.isdigit():
                queryset = queryset.filter(category_id=int(category_id))
            else:
                return queryset.none()

        if params.get("low_stock", "").lower() == "true":
            queryset = queryset.filter(stock_quantity__lte=F("low_stock_threshold"))

        return queryset

    def perform_destroy(self, instance):
        instance.is_active = False
        instance.save(update_fields=["is_active", "updated_at"])

    @action(detail=True, methods=["post"])
    def restock(self, request, pk=None):
        product = self.get_object()
        serializer = RestockSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        quantity = serializer.validated_data["quantity"]
        Product.objects.filter(pk=product.pk).update(
            stock_quantity=F("stock_quantity") + quantity,
            updated_at=timezone.now(),
        )
        product.refresh_from_db()
        return Response(self.get_serializer(product).data, status=status.HTTP_200_OK)
