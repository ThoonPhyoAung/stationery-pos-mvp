from decimal import Decimal

from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from inventory.models import Category, Product

User = get_user_model()


class InventoryAPITests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(username="owner", password="password123")
        self.client.force_authenticate(user=self.user)
        self.pencils = Category.objects.create(name="Pencils")
        self.notebooks = Category.objects.create(name="Notebooks")

        self.pencil_hb = Product.objects.create(
            name="Staedtler HB",
            category=self.pencils,
            barcode="4007817104019",
            cost_price=Decimal("300.00"),
            selling_price=Decimal("500.00"),
            stock_quantity=3,
            low_stock_threshold=5,
        )
        self.notebook_a5 = Product.objects.create(
            name="A5 Grid Notebook",
            category=self.notebooks,
            barcode="8850001000012",
            cost_price=Decimal("1000.00"),
            selling_price=Decimal("1500.00"),
            stock_quantity=20,
            low_stock_threshold=5,
        )

    def test_requires_authentication(self):
        self.client.force_authenticate(user=None)
        response = self.client.get(reverse("product-list"))
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_category_list_and_create(self):
        url = reverse("category-list-create")
        res = self.client.get(url)
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual([c["name"] for c in res.data], ["Notebooks", "Pencils"])

        create_res = self.client.post(url, {"name": "Erasers"}, format="json")
        self.assertEqual(create_res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(Category.objects.count(), 3)

    def test_create_product_rejects_negative_values(self):
        url = reverse("product-list")
        for field in ("selling_price", "cost_price", "stock_quantity"):
            payload = {
                "name": "Bad Product",
                "category": self.pencils.id,
                "selling_price": "500.00",
                "cost_price": "200.00",
                "stock_quantity": 10,
            }
            payload[field] = "-1" if field == "stock_quantity" else "-10.00"
            res = self.client.post(url, payload, format="json")
            self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST, msg=field)

    def test_product_filters(self):
        url = reverse("product-list")

        # Partial name search
        res = self.client.get(url, {"search": "staed"})
        self.assertEqual(len(res.data), 1)
        self.assertEqual(res.data[0]["id"], self.pencil_hb.id)

        # Exact barcode search
        res = self.client.get(url, {"search": "8850001000012"})
        self.assertEqual(len(res.data), 1)
        self.assertEqual(res.data[0]["id"], self.notebook_a5.id)

        # Category filter
        res = self.client.get(url, {"category": self.notebooks.id})
        self.assertEqual([p["id"] for p in res.data], [self.notebook_a5.id])

        # Low stock filter
        res = self.client.get(url, {"low_stock": "true"})
        self.assertEqual([p["id"] for p in res.data], [self.pencil_hb.id])

    def test_soft_delete_and_include_inactive(self):
        detail_url = reverse("product-detail", args=[self.pencil_hb.id])
        delete_res = self.client.delete(detail_url)
        self.assertEqual(delete_res.status_code, status.HTTP_204_NO_CONTENT)

        self.pencil_hb.refresh_from_db()
        self.assertFalse(self.pencil_hb.is_active)

        list_url = reverse("product-list")
        active_res = self.client.get(list_url)
        self.assertEqual([p["id"] for p in active_res.data], [self.notebook_a5.id])

        all_res = self.client.get(list_url, {"include_inactive": "true"})
        self.assertEqual(len(all_res.data), 2)

    def test_restock_atomically_increments_stock(self):
        url = reverse("product-restock", args=[self.pencil_hb.id])
        res = self.client.post(url, {"quantity": 12}, format="json")
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data["stock_quantity"], 15)

        self.pencil_hb.refresh_from_db()
        self.assertEqual(self.pencil_hb.stock_quantity, 15)

        bad_res = self.client.post(url, {"quantity": 0}, format="json")
        self.assertEqual(bad_res.status_code, status.HTTP_400_BAD_REQUEST)
