from datetime import datetime, timezone as dt_timezone
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from inventory.models import Category, Product
from sales.models import Sale, SaleItem

User = get_user_model()


class SalesAPITests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(username="owner", password="password123")
        self.client.force_authenticate(user=self.user)
        self.category = Category.objects.create(name="Stationery")

        self.pen = Product.objects.create(
            name="Blue Gel Pen",
            category=self.category,
            cost_price=Decimal("300.00"),
            selling_price=Decimal("500.00"),
            stock_quantity=10,
        )
        self.ruler = Product.objects.create(
            name="Steel Ruler",
            category=self.category,
            cost_price=None,
            selling_price=Decimal("1000.00"),
            stock_quantity=5,
        )

    def test_cash_checkout_calculates_change_and_deducts_stock(self):
        url = reverse("sale-checkout")
        payload = {
            "sale_type": "CASH",
            "amount_received": "3000.00",
            "items": [
                {"product_id": self.pen.id, "quantity": 2},
                {"product_id": self.ruler.id, "quantity": 1},
            ],
        }
        res = self.client.post(url, payload, format="json")
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(res.data["total_amount"], "2000.00")
        self.assertEqual(res.data["amount_received"], "3000.00")
        self.assertEqual(res.data["change_amount"], "1000.00")
        self.assertTrue(res.data["is_paid"])
        self.assertIsNotNone(res.data["paid_at"])
        self.assertEqual(len(res.data["items"]), 2)

        self.pen.refresh_from_db()
        self.ruler.refresh_from_db()
        self.assertEqual(self.pen.stock_quantity, 8)
        self.assertEqual(self.ruler.stock_quantity, 4)

    def test_checkout_rolls_back_on_insufficient_stock(self):
        url = reverse("sale-checkout")
        payload = {
            "sale_type": "CASH",
            "amount_received": "20000.00",
            "items": [
                {"product_id": self.pen.id, "quantity": 2},
                {"product_id": self.ruler.id, "quantity": 99},
            ],
        }
        res = self.client.post(url, payload, format="json")
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("Steel Ruler", res.data["detail"])

        self.pen.refresh_from_db()
        self.ruler.refresh_from_db()
        self.assertEqual(self.pen.stock_quantity, 10)
        self.assertEqual(self.ruler.stock_quantity, 5)
        self.assertEqual(Sale.objects.count(), 0)
        self.assertEqual(SaleItem.objects.count(), 0)

    def test_checkout_rejects_negative_quantity_and_inactive_product(self):
        url = reverse("sale-checkout")
        neg_res = self.client.post(
            url,
            {
                "sale_type": "CASH",
                "amount_received": "500.00",
                "items": [{"product_id": self.pen.id, "quantity": -1}],
            },
            format="json",
        )
        self.assertEqual(neg_res.status_code, status.HTTP_400_BAD_REQUEST)

        self.pen.is_active = False
        self.pen.save(update_fields=["is_active"])
        inactive_res = self.client.post(
            url,
            {
                "sale_type": "CASH",
                "amount_received": "500.00",
                "items": [{"product_id": self.pen.id, "quantity": 1}],
            },
            format="json",
        )
        self.assertEqual(inactive_res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("inactive", inactive_res.data["detail"].lower())

    def test_credit_checkout_unpaid_ledger_and_mark_paid_flow(self):
        checkout_url = reverse("sale-checkout")
        # Missing customer_name rejected
        bad_res = self.client.post(
            checkout_url,
            {
                "sale_type": "CREDIT",
                "items": [{"product_id": self.pen.id, "quantity": 2}],
            },
            format="json",
        )
        self.assertEqual(bad_res.status_code, status.HTTP_400_BAD_REQUEST)

        # Valid credit sale
        res = self.client.post(
            checkout_url,
            {
                "sale_type": "CREDIT",
                "customer_name": "Ko Aung",
                "items": [{"product_id": self.pen.id, "quantity": 2}],
            },
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertFalse(res.data["is_paid"])
        self.assertIsNone(res.data["paid_at"])
        self.assertIsNone(res.data["amount_received"])
        self.assertIsNone(res.data["change_amount"])
        sale_id = res.data["id"]

        # Appears in unpaid filter
        unpaid_res = self.client.get(reverse("sale-list"), {"status": "unpaid"})
        self.assertEqual(unpaid_res.status_code, status.HTTP_200_OK)
        self.assertEqual([s["id"] for s in unpaid_res.data], [sale_id])

        # Mark as paid
        mark_url = reverse("sale-mark-paid", args=[sale_id])
        paid_res = self.client.post(mark_url)
        self.assertEqual(paid_res.status_code, status.HTTP_200_OK)
        self.assertTrue(paid_res.data["is_paid"])
        self.assertIsNotNone(paid_res.data["paid_at"])

        # Double mark-paid rejected
        dup_res = self.client.post(mark_url)
        self.assertEqual(dup_res.status_code, status.HTTP_400_BAD_REQUEST)

        # No longer in unpaid filter
        unpaid_after = self.client.get(reverse("sale-list"), {"status": "unpaid"})
        self.assertEqual(len(unpaid_after.data), 0)

    def test_daily_monthly_yearly_profit_reports(self):
        # Day 1 in March 2025: CASH sale (2 pens @ 500 cost 300 -> profit 400; 1 ruler @ 1000 cost None -> profit 1000)
        s1 = Sale.objects.create(
            sale_type="CASH",
            total_amount=Decimal("2000.00"),
            amount_received=Decimal("2000.00"),
            change_amount=Decimal("0.00"),
            is_paid=True,
        )
        SaleItem.objects.create(
            sale=s1, product=self.pen, quantity=2,
            unit_cost=Decimal("300.00"), unit_price=Decimal("500.00"), subtotal=Decimal("1000.00"),
        )
        SaleItem.objects.create(
            sale=s1, product=self.ruler, quantity=1,
            unit_cost=None, unit_price=Decimal("1000.00"), subtotal=Decimal("1000.00"),
        )
        Sale.objects.filter(pk=s1.pk).update(created_at=datetime(2025, 3, 10, 9, 0, tzinfo=dt_timezone.utc))

        # Day 2 in March 2025: unpaid CREDIT sale (1 pen -> 500, profit 200)
        s2 = Sale.objects.create(
            sale_type="CREDIT",
            customer_name="Ma Su",
            total_amount=Decimal("500.00"),
            is_paid=False,
        )
        SaleItem.objects.create(
            sale=s2, product=self.pen, quantity=1,
            unit_cost=Decimal("300.00"), unit_price=Decimal("500.00"), subtotal=Decimal("500.00"),
        )
        Sale.objects.filter(pk=s2.pk).update(created_at=datetime(2025, 3, 11, 10, 0, tzinfo=dt_timezone.utc))

        # April 2025: paid CREDIT sale (2 pens -> 1000, profit 400)
        s3 = Sale.objects.create(
            sale_type="CREDIT",
            customer_name="U Ba",
            total_amount=Decimal("1000.00"),
            is_paid=True,
        )
        SaleItem.objects.create(
            sale=s3, product=self.pen, quantity=2,
            unit_cost=Decimal("300.00"), unit_price=Decimal("500.00"), subtotal=Decimal("1000.00"),
        )
        Sale.objects.filter(pk=s3.pk).update(created_at=datetime(2025, 4, 2, 12, 0, tzinfo=dt_timezone.utc))

        url = reverse("sale-report")

        daily = self.client.get(url, {"period": "daily", "date": "2025-03-10"})
        self.assertEqual(daily.status_code, status.HTTP_200_OK)
        self.assertEqual(
            daily.data,
            {
                "total_sales": "2000.00",
                "cash_collected": "2000.00",
                "credit_outstanding": "0.00",
                "credit_collected": "0.00",
                "estimated_profit": "1400.00",
                "sale_count": 1,
            },
        )

        monthly = self.client.get(url, {"period": "monthly", "month": "2025-03"})
        self.assertEqual(monthly.status_code, status.HTTP_200_OK)
        self.assertEqual(
            monthly.data,
            {
                "total_sales": "2500.00",
                "cash_collected": "2000.00",
                "credit_outstanding": "500.00",
                "credit_collected": "0.00",
                "estimated_profit": "1600.00",
                "sale_count": 2,
            },
        )

        yearly = self.client.get(url, {"period": "yearly", "year": "2025"})
        self.assertEqual(yearly.status_code, status.HTTP_200_OK)
        self.assertEqual(
            yearly.data,
            {
                "total_sales": "3500.00",
                "cash_collected": "2000.00",
                "credit_outstanding": "500.00",
                "credit_collected": "1000.00",
                "estimated_profit": "2000.00",
                "sale_count": 3,
            },
        )
