from collections import defaultdict
from datetime import datetime, time
from decimal import Decimal

from django.db import transaction
from django.db.models import Count, DecimalField, ExpressionWrapper, F, Q, Sum, Value
from django.db.models.functions import Coalesce
from django.utils import timezone

from inventory.models import Product
from sales.models import Sale, SaleItem

ZERO = Decimal("0.00")


class SaleServiceError(Exception):
    def __init__(self, message, status_code=400):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


def _make_aware_start(year, month, day):
    tz = timezone.get_current_timezone()
    return timezone.make_aware(datetime.combine(datetime(year, month, day).date(), time.min), tz)


def parse_date_range(date_str=None, month_str=None, year_str=None):
    """Return a timezone-aware [start, end) range for a date, month, or year string."""
    if date_str:
        try:
            dt = datetime.strptime(date_str, "%Y-%m-%d").date()
        except ValueError:
            raise SaleServiceError("Invalid date format. Use YYYY-MM-DD.")
        start = _make_aware_start(dt.year, dt.month, dt.day)
        return start, start + timezone.timedelta(days=1)

    if month_str:
        try:
            dt = datetime.strptime(month_str, "%Y-%m").date()
        except ValueError:
            raise SaleServiceError("Invalid month format. Use YYYY-MM.")
        start = _make_aware_start(dt.year, dt.month, 1)
        if dt.month == 12:
            end = _make_aware_start(dt.year + 1, 1, 1)
        else:
            end = _make_aware_start(dt.year, dt.month + 1, 1)
        return start, end

    if year_str:
        try:
            year = int(year_str)
            if year < 1 or year > 9999:
                raise ValueError
        except ValueError:
            raise SaleServiceError("Invalid year format. Use YYYY.")
        return _make_aware_start(year, 1, 1), _make_aware_start(year + 1, 1, 1)

    return None, None


def process_checkout(*, sale_type, items, amount_received=None, customer_name="", note=""):
    if sale_type not in ("CASH", "CREDIT"):
        raise SaleServiceError("sale_type must be 'CASH' or 'CREDIT'.")

    if not items:
        raise SaleServiceError("At least one item is required for checkout.")

    qty_by_product_id = defaultdict(int)
    for item in items:
        product_id = item.get("product_id")
        quantity = item.get("quantity")
        if not isinstance(product_id, int) or product_id < 1:
            raise SaleServiceError("Each item must have a valid positive product_id.")
        if not isinstance(quantity, int) or quantity < 1:
            raise SaleServiceError("Item quantities must be at least 1.")
        qty_by_product_id[product_id] += quantity

    customer_name = (customer_name or "").strip()
    note = (note or "").strip()

    with transaction.atomic():
        sorted_ids = sorted(qty_by_product_id.keys())
        locked_products = {
            p.pk: p
            for p in Product.objects.select_for_update().filter(pk__in=sorted_ids).order_by("pk")
        }

        total_amount = ZERO
        sale_item_rows = []

        for product_id in sorted_ids:
            product = locked_products.get(product_id)
            if product is None:
                raise SaleServiceError(f"Product ID {product_id} not found.")
            if not product.is_active:
                raise SaleServiceError(f"Product '{product.name}' is inactive and cannot be sold.")

            qty = qty_by_product_id[product_id]
            if product.stock_quantity < qty:
                raise SaleServiceError(
                    f"Insufficient stock for '{product.name}': "
                    f"requested {qty}, available {product.stock_quantity}."
                )

            unit_price = product.selling_price
            unit_cost = product.cost_price
            subtotal = (unit_price * qty).quantize(Decimal("0.01"))
            total_amount += subtotal

            sale_item_rows.append(
                {
                    "product": product,
                    "quantity": qty,
                    "unit_cost": unit_cost,
                    "unit_price": unit_price,
                    "subtotal": subtotal,
                }
            )

        now = timezone.now()
        if sale_type == "CASH":
            if amount_received is None:
                raise SaleServiceError("amount_received is required for CASH sales.")
            if amount_received < total_amount:
                raise SaleServiceError(
                    f"amount_received ({amount_received}) is less than total_amount ({total_amount})."
                )
            change_amount = (amount_received - total_amount).quantize(Decimal("0.01"))
            is_paid = True
            paid_at = now
        else:
            if not customer_name:
                raise SaleServiceError("customer_name is required for CREDIT sales.")
            amount_received = None
            change_amount = None
            is_paid = False
            paid_at = None

        sale = Sale.objects.create(
            sale_type=sale_type,
            total_amount=total_amount,
            amount_received=amount_received,
            change_amount=change_amount,
            customer_name=customer_name or None,
            note=note or None,
            is_paid=is_paid,
            paid_at=paid_at,
        )

        SaleItem.objects.bulk_create(
            [SaleItem(sale=sale, **row) for row in sale_item_rows]
        )

        for row in sale_item_rows:
            Product.objects.filter(pk=row["product"].pk).update(
                stock_quantity=F("stock_quantity") - row["quantity"],
                updated_at=now,
            )

    return Sale.objects.prefetch_related("items__product").get(pk=sale.pk)


def mark_sale_as_paid(sale_id):
    with transaction.atomic():
        sale = Sale.objects.select_for_update().filter(pk=sale_id).first()
        if sale is None:
            raise SaleServiceError("Sale not found.", status_code=404)
        if sale.is_paid:
            raise SaleServiceError("Sale is already paid.")

        sale.is_paid = True
        sale.paid_at = timezone.now()
        sale.save(update_fields=["is_paid", "paid_at"])

    return Sale.objects.prefetch_related("items__product").get(pk=sale.pk)


def get_sales_report(*, period="daily", date_str=None, month_str=None, year_str=None):
    period = (period or "daily").lower()
    today = timezone.localdate()

    if period == "daily":
        start_dt, end_dt = parse_date_range(date_str=date_str or today.strftime("%Y-%m-%d"))
    elif period == "monthly":
        start_dt, end_dt = parse_date_range(month_str=month_str or today.strftime("%Y-%m"))
    elif period == "yearly":
        start_dt, end_dt = parse_date_range(year_str=year_str or today.strftime("%Y"))
    else:
        raise SaleServiceError("period must be 'daily', 'monthly', or 'yearly'.")

    sales_qs = Sale.objects.filter(created_at__gte=start_dt, created_at__lt=end_dt)

    money_field = DecimalField(max_digits=14, decimal_places=2)
    agg = sales_qs.aggregate(
        total_sales=Coalesce(Sum("total_amount"), Value(ZERO), output_field=money_field),
        cash_collected=Coalesce(
            Sum("total_amount", filter=Q(sale_type="CASH")),
            Value(ZERO),
            output_field=money_field,
        ),
        credit_outstanding=Coalesce(
            Sum("total_amount", filter=Q(sale_type="CREDIT", is_paid=False)),
            Value(ZERO),
            output_field=money_field,
        ),
        credit_collected=Coalesce(
            Sum("total_amount", filter=Q(sale_type="CREDIT", is_paid=True)),
            Value(ZERO),
            output_field=money_field,
        ),
        sale_count=Count("id"),
    )

    profit_expr = ExpressionWrapper(
        (F("unit_price") - Coalesce(F("unit_cost"), Value(ZERO), output_field=money_field))
        * F("quantity"),
        output_field=money_field,
    )
    profit_agg = SaleItem.objects.filter(sale__in=sales_qs).aggregate(
        estimated_profit=Coalesce(Sum(profit_expr), Value(ZERO), output_field=money_field),
    )

    return {
        "total_sales": f"{Decimal(agg['total_sales']).quantize(Decimal('0.01'))}",
        "cash_collected": f"{Decimal(agg['cash_collected']).quantize(Decimal('0.01'))}",
        "credit_outstanding": f"{Decimal(agg['credit_outstanding']).quantize(Decimal('0.01'))}",
        "credit_collected": f"{Decimal(agg['credit_collected']).quantize(Decimal('0.01'))}",
        "estimated_profit": f"{Decimal(profit_agg['estimated_profit']).quantize(Decimal('0.01'))}",
        "sale_count": agg["sale_count"],
    }
