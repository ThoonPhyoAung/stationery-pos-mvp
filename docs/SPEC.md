# Stationery Shop POS MVP — Technical Specification

## 1. Product Context & Constraints
- **Target User:** Single shop owner operating a small stationery shop using a **mobile phone only** (no dedicated POS desktop or physical barcode scanner).
- **Payments:** Cash (with change calculation) and Credit (unpaid customer ledger, full settlement via "Mark as Paid"). No receipt printing required.
- **Inventory:** High variety of flat items (e.g., multiple pencil grades/brands). Optional barcode scan via phone camera, optional product photo, configurable per-item low-stock threshold.
- **History:** Must retain and query 5–10 years of daily, monthly, and yearly sales and profit history accurately.

## 2. Tech Stack & $0 Deployment Architecture
- **Frontend:** React + Vite + TypeScript + Tailwind CSS (Mobile-first UI) -> Hosted on **Vercel** (HTTPS required for camera barcode scanning).
- **Backend:** Django + Django REST Framework + SimpleJWT -> Hosted on **Render** (Free Tier) + `cron-job.org` ping on `/api/v1/health/`.
- **Database:** SQLite (local dev) / PostgreSQL on **Neon** (production via `DATABASE_URL`).
- **Image Storage:** **Cloudinary** (free tier).

## 3. Database Schema (4 Core Models)

### `inventory.Category`
- `id`: AutoField (PK)
- `name`: CharField(max_length=100, unique=True)
- `created_at`: DateTimeField(auto_now_add=True)

### `inventory.Product`
- `id`: AutoField (PK)
- `name`: CharField(max_length=255, db_index=True)
- `category`: ForeignKey(Category, on_delete=models.PROTECT, related_name="products")
- `barcode`: CharField(max_length=100, unique=True, null=True, blank=True, db_index=True)
- `image_url`: URLField(max_length=500, null=True, blank=True)
- `cost_price`: DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
- `selling_price`: DecimalField(max_digits=12, decimal_places=2)
- `stock_quantity`: IntegerField(default=0)
- `low_stock_threshold`: IntegerField(default=5)
- `is_active`: BooleanField(default=True) # Soft delete to preserve historical sales
- `created_at`: DateTimeField(auto_now_add=True)
- `updated_at`: DateTimeField(auto_now=True)

### `sales.Sale`
- `id`: AutoField (PK)
- `sale_type`: CharField(max_length=10, choices=[("CASH", "Cash"), ("CREDIT", "Credit")], default="CASH")
- `total_amount`: DecimalField(max_digits=12, decimal_places=2)
- `amount_received`: DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
- `change_amount`: DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
- `customer_name`: CharField(max_length=255, null=True, blank=True)
- `note`: TextField(null=True, blank=True)
- `is_paid`: BooleanField(default=True) # False for CREDIT until settled
- `paid_at`: DateTimeField(null=True, blank=True)
- `created_at`: DateTimeField(auto_now_add=True, db_index=True)

### `sales.SaleItem`
- `id`: AutoField (PK)
- `sale`: ForeignKey(Sale, on_delete=models.CASCADE, related_name="items")
- `product`: ForeignKey(Product, on_delete=models.PROTECT)
- `quantity`: PositiveIntegerField()
- `unit_cost`: DecimalField(max_digits=12, decimal_places=2, null=True, blank=True) # Snapshot at time of sale
- `unit_price`: DecimalField(max_digits=12, decimal_places=2) # Snapshot at time of sale
- `subtotal`: DecimalField(max_digits=12, decimal_places=2)

## 4. Engineering Rules
- Never use `FloatField` for currency; always use `DecimalField(max_digits=12, decimal_places=2)`.
- Wrap checkout in `transaction.atomic()` with `select_for_update()` on `Product` rows to prevent negative stock race conditions.
- Soft-delete products (`is_active=False`) instead of hard-deleting them.


## 5. API Endpoints & Business Rules (Milestone 2)

All endpoints below require JWT authentication (`IsAuthenticated`), except `/api/v1/health/` and `/api/v1/auth/*`.

### A. Inventory Endpoints (`/api/v1/inventory/`)
1. `GET /api/v1/inventory/categories/` & `POST /api/v1/inventory/categories/`
   - List all categories (ordered by name) or create a new category.
2. `GET /api/v1/inventory/products/`
   - Lists active products by default (`is_active=True`).
   - Query params:
     - `?search=<text>` -> case-insensitive partial match on `name` OR exact match on `barcode`.
     - `?category=<id>` -> filter by category ID.
     - `?low_stock=true` -> filter where `stock_quantity <= low_stock_threshold`.
     - `?include_inactive=true` -> optionally show inactive items.
3. `POST /api/v1/inventory/products/`
   - Create a product (`name`, `category`, `selling_price`, `stock_quantity` required; `cost_price`, `barcode`, `image_url`, `low_stock_threshold` optional).
   - Reject negative `selling_price`, `cost_price`, or `stock_quantity`.
4. `PATCH /api/v1/inventory/products/<id>/` & `DELETE /api/v1/inventory/products/<id>/`
   - `PATCH`: Update product details.
   - `DELETE`: Perform **soft delete** (`is_active = False`) and return `204 No Content` (never hard-delete).
5. `POST /api/v1/inventory/products/<id>/restock/`
   - Body: `{"quantity": <positive_int>}` (e.g., `1`, `12`).
   - Atomically increments `stock_quantity` using `F('stock_quantity') + quantity` and returns updated product.

### B. Sales, Credit & Report Endpoints (`/api/v1/sales/`)
1. `POST /api/v1/sales/checkout/`
   - Body:
     ```json
     {
       "sale_type": "CASH",
       "amount_received": "5000.00",
       "customer_name": "",
       "note": "",
       "items": [
         {"product_id": 1, "quantity": 2},
         {"product_id": 3, "quantity": 1}
       ]
     }
     ```
   - **Critical Business Logic (`transaction.atomic()`):**
     - Validate `items` is non-empty and all quantities are `>= 1`.
     - Lock target `Product` rows with `select_for_update()`. Reject if any product is inactive (`is_active=False`) or `stock_quantity < quantity` (return `400 Bad Request` with clear message naming the product).
     - Compute `unit_price` and `unit_cost` from current `Product` snapshot; compute `subtotal` and `total_amount` on the backend (never trust client-sent totals).
     - If `sale_type == "CASH"`: require `amount_received >= total_amount`, calculate `change_amount = amount_received - total_amount`, set `is_paid = True`, `paid_at = timezone.now()`.
     - If `sale_type == "CREDIT"`: require non-empty `customer_name`, set `is_paid = False`, `paid_at = None`, `amount_received = None`, `change_amount = None`.
     - Deduct `stock_quantity` for each sold product and create `Sale` + `SaleItem` records.
2. `GET /api/v1/sales/`
   - List sales history (ordered by `-created_at`), including nested `items` (with `product_name`).
   - Query params:
     - `?status=unpaid` -> filter `sale_type="CREDIT", is_paid=False` (for Credit Ledger tab).
     - `?date=YYYY-MM-DD` -> filter by single day.
     - `?month=YYYY-MM` -> filter by year and month.
     - `?year=YYYY` -> filter by year.
3. `POST /api/v1/sales/<id>/mark-paid/`
   - Set `is_paid = True` and `paid_at = timezone.now()` for an unpaid credit sale. Return `400` if already paid.
4. `GET /api/v1/sales/report/`
   - Query params: `?period=daily&date=YYYY-MM-DD` (default today), `?period=monthly&month=YYYY-MM`, or `?period=yearly&year=YYYY`.
   - Returns:
     - `total_sales` (sum of `total_amount`)
     - `cash_collected` (sum of `total_amount` where `sale_type="CASH"`)
     - `credit_outstanding` (sum of `total_amount` where `sale_type="CREDIT"` and `is_paid=False`)
     - `credit_collected` (sum of `total_amount` where `sale_type="CREDIT"` and `is_paid=True`)
     - `estimated_profit` (sum of `(unit_price - COALESCE(unit_cost, 0)) * quantity` across `SaleItem`s in that period)
     - `sale_count` (total number of sales)