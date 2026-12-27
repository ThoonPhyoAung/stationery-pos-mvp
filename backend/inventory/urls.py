from django.urls import include, path
from rest_framework.routers import DefaultRouter

from inventory.views import CategoryListCreateView, ProductViewSet

router = DefaultRouter()
router.register("products", ProductViewSet, basename="product")

urlpatterns = [
    path("categories/", CategoryListCreateView.as_view(), name="category-list-create"),
    path("", include(router.urls)),
]
