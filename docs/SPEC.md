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