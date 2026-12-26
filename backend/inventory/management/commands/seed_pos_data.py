import os
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand

from inventory.models import Category, Product

CATEGORIES = [
    "Pens & Markers",
    "Pencils & Drawing",
    "Notebooks & Paper",
    "Erasers & Sharpeners",
]

PRODUCTS = [
    {
        "name": "Pilot G-2 0.5mm Black Gel Pen",
        "category": "Pens & Markers",
        "barcode": "4902505162107",
        "cost_price": Decimal("1800.00"),
        "selling_price": Decimal("2500.00"),
        "stock_quantity": 40,
        "low_stock_threshold": 10,
    },
    {
        "name": "Ballpoint Pen Blue (Local Pack Single)",
        "category": "Pens & Markers",
        "barcode": None,
        "cost_price": Decimal("200.00"),
        "selling_price": Decimal("350.00"),
        "stock_quantity": 100,
        "low_stock_threshold": 20,
    },
    {
        "name": "Artline 70 Permanent Marker Black",
        "category": "Pens & Markers",
        "barcode": "4974052811012",
        "cost_price": Decimal("2200.00"),
        "selling_price": Decimal("3000.00"),
        "stock_quantity": 18,
        "low_stock_threshold": 5,
    },
    {
        "name": "Staedtler Mars Lumograph 2B Pencil",
        "category": "Pencils & Drawing",
        "barcode": "4007817104217",
        "cost_price": Decimal("900.00"),
        "selling_price": Decimal("1400.00"),
        "stock_quantity": 36,
        "low_stock_threshold": 10,
    },
    {
        "name": "Staedtler Mars Lumograph HB Pencil",
        "category": "Pencils & Drawing",
        "barcode": "4007817104200",
        "cost_price": Decimal("900.00"),
        "selling_price": Decimal("1400.00"),
        "stock_quantity": 30,
        "low_stock_threshold": 10,
    },
    {
        "name": "Loose HB Drawing Pencil (Unbranded)",
        "category": "Pencils & Drawing",
        "barcode": None,
        "cost_price": Decimal("150.00"),
        "selling_price": Decimal("300.00"),
        "stock_quantity": 60,
        "low_stock_threshold": 15,
    },
    {
        "name": "A4 Exercise Book 80 Pages (Single Line)",
        "category": "Notebooks & Paper",
        "barcode": "8850001000012",
        "cost_price": Decimal("1200.00"),
        "selling_price": Decimal("1800.00"),
        "stock_quantity": 50,
        "low_stock_threshold": 10,
    },
    {
        "name": "Spiral Notebook B5 120 Pages",
        "category": "Notebooks & Paper",
        "barcode": "8850001000029",
        "cost_price": Decimal("2500.00"),
        "selling_price": Decimal("3500.00"),
        "stock_quantity": 25,
        "low_stock_threshold": 5,
    },
    {
        "name": "Loose Graph Paper Sheet (A4)",
        "category": "Notebooks & Paper",
        "barcode": None,
        "cost_price": Decimal("50.00"),
        "selling_price": Decimal("100.00"),
        "stock_quantity": 200,
        "low_stock_threshold": 30,
    },
    {
        "name": "Pentel Hi-Polymer Eraser Small",
        "category": "Erasers & Sharpeners",
        "barcode": "4902506000026",
        "cost_price": Decimal("500.00"),
        "selling_price": Decimal("800.00"),
        "stock_quantity": 45,
        "low_stock_threshold": 10,
    },
    {
        "name": "Single-Hole Metal Pencil Sharpener",
        "category": "Erasers & Sharpeners",
        "barcode": None,
        "cost_price": Decimal("300.00"),
        "selling_price": Decimal("500.00"),
        "stock_quantity": 30,
        "low_stock_threshold": 8,
    },
    {
        "name": "White School Eraser (Loose)",
        "category": "Erasers & Sharpeners",
        "barcode": None,
        "cost_price": Decimal("150.00"),
        "selling_price": Decimal("300.00"),
        "stock_quantity": 50,
        "low_stock_threshold": 10,
    },
]


class Command(BaseCommand):
    help = "Seed initial superuser, stationery categories, and sample products idempotently."

    def handle(self, *args, **options):
        user_model = get_user_model()
        username = os.getenv("DJANGO_SUPERUSER_USERNAME", "owner")
        email = os.getenv("DJANGO_SUPERUSER_EMAIL", "owner@example.com")
        password = os.getenv("DJANGO_SUPERUSER_PASSWORD", "changeme123")

        _, user_created = user_model.objects.get_or_create(
            username=username,
            defaults={
                "email": email,
                "is_staff": True,
                "is_superuser": True,
            },
        )
        if user_created:
            user = user_model.objects.get(username=username)
            user.set_password(password)
            user.save(update_fields=["password"])
            self.stdout.write(self.style.SUCCESS(f"Created superuser '{username}'"))
        else:
            self.stdout.write(f"Superuser '{username}' already exists")

        categories = {}
        cat_created = 0
        for name in CATEGORIES:
            cat, created = Category.objects.get_or_create(name=name)
            categories[name] = cat
            if created:
                cat_created += 1

        prod_created = 0
        for item in PRODUCTS:
            category = categories[item["category"]]
            barcode = item["barcode"]
            lookup = {"barcode": barcode} if barcode else {"name": item["name"], "category": category}
            defaults = {
                "name": item["name"],
                "category": category,
                "barcode": barcode,
                "cost_price": item["cost_price"],
                "selling_price": item["selling_price"],
                "stock_quantity": item["stock_quantity"],
                "low_stock_threshold": item["low_stock_threshold"],
            }
            _, created = Product.objects.get_or_create(**lookup, defaults=defaults)
            if created:
                prod_created += 1

        self.stdout.write(
            self.style.SUCCESS(
                f"Seed complete: {cat_created} categories created, {prod_created} products created."
            )
        )
