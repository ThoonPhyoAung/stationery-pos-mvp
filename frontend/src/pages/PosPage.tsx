import { AlertCircle, RefreshCw, ScanLine, Search, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";

import { ApiError, inventoryApi } from "../api/client";
import { BarcodeScannerModal } from "../components/common/BarcodeScannerModal";
import { AppShell } from "../components/layout/AppShell";
import { CartBar } from "../components/pos/CartBar";
import {
  CheckoutDrawer,
  type CartEntry,
} from "../components/pos/CheckoutDrawer";
import { ProductGridCard } from "../components/pos/ProductGridCard";
import { useToast } from "../context/ToastContext";
import type { Category, Product, Sale } from "../types/api";
import { formatMoney, toCents } from "../utils/format";

export function PosPage() {
  const { showToast } = useToast();

  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [cart, setCart] = useState<Record<number, CartEntry>>({});
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 200);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let active = true;
    inventoryApi
      .listCategories()
      .then((data) => {
        if (active) setCategories(data);
      })
      .catch(() => {
        // Products fetch surfaces connectivity errors
      });
    return () => {
      active = false;
    };
  }, []);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await inventoryApi.listProducts({
        search: debouncedSearch || undefined,
        category: selectedCategory ?? undefined,
      });
      setProducts(data);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Could not load products.",
      );
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, selectedCategory]);

  useEffect(() => {
    void loadProducts();
  }, [loadProducts]);

  const cartItems = useMemo(() => Object.values(cart), [cart]);
  const cartCount = useMemo(
    () => cartItems.reduce((sum, entry) => sum + entry.quantity, 0),
    [cartItems],
  );
  const cartTotalCents = useMemo(
    () =>
      cartItems.reduce(
        (sum, entry) =>
          sum + toCents(entry.product.selling_price) * entry.quantity,
        0,
      ),
    [cartItems],
  );

  const addToCart = useCallback(
    (product: Product) => {
      if (product.stock_quantity <= 0) return;

      setCart((prev) => {
        const existing = prev[product.id];
        const nextQty = existing ? existing.quantity + 1 : 1;
        if (nextQty > product.stock_quantity) {
          showToast(
            `Only ${product.stock_quantity} left for ${product.name}.`,
            "info",
          );
          return prev;
        }
        return {
          ...prev,
          [product.id]: { product, quantity: nextQty },
        };
      });
    },
    [showToast],
  );

  const updateCartQty = useCallback((productId: number, delta: number) => {
    setCart((prev) => {
      const existing = prev[productId];
      if (!existing) return prev;
      const nextQty = existing.quantity + delta;
      if (nextQty <= 0) {
        const next = { ...prev };
        delete next[productId];
        return next;
      }
      const clamped = Math.min(nextQty, existing.product.stock_quantity);
      return {
        ...prev,
        [productId]: { ...existing, quantity: clamped },
      };
    });
  }, []);

  const removeCartItem = useCallback((productId: number) => {
    setCart((prev) => {
      const next = { ...prev };
      delete next[productId];
      return next;
    });
  }, []);

  const handleBarcodeDetected = useCallback(
    async (barcode: string) => {
      try {
        const matches = await inventoryApi.listProducts({ search: barcode });
        const exact = matches.find((p) => p.barcode === barcode);
        if (exact) {
          if (exact.stock_quantity <= 0) {
            showToast(`${exact.name} is out of stock.`, "error");
          } else {
            addToCart(exact);
            showToast(`Added ${exact.name}`, "success");
          }
          return;
        }
        setSelectedCategory(null);
        setSearch(barcode);
        if (matches.length === 0) {
          showToast(`No product found for barcode ${barcode}.`, "info");
        }
      } catch (err) {
        showToast(
          err instanceof ApiError
            ? err.message
            : "Barcode lookup failed.",
          "error",
        );
      }
    },
    [addToCart, showToast],
  );

  const handleCheckoutSuccess = useCallback(
    (sale: Sale) => {
      setCheckoutOpen(false);
      setCart({});
      if (sale.sale_type === "CASH") {
        const changeNote =
          sale.change_amount && toCents(sale.change_amount) > 0
            ? ` · Change ${formatMoney(sale.change_amount)}`
            : "";
        showToast(
          `Cash sale ${formatMoney(sale.total_amount)}${changeNote}`,
          "success",
        );
      } else {
        showToast(
          `Credit saved for ${sale.customer_name || "customer"} (${formatMoney(sale.total_amount)})`,
          "success",
        );
      }
      void loadProducts();
    },
    [loadProducts, showToast],
  );

  return (
    <AppShell
      title="Sell"
      subtitle={
        loading ? "Loading catalog..." : `${products.length} items shown`
      }
      bottomOffsetClass={cartCount > 0 ? "pb-36" : "pb-20"}
    >
      {/* Search + Category Filter Header */}
      <div className="sticky top-[56px] z-20 space-y-2.5 border-b border-slate-200 bg-[#f8fafc] px-3.5 pb-3 pt-3">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search item or barcode..."
              aria-label="Search products"
              className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white pl-9 pr-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            />
            {search ? (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Clear search"
                className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            ) : null}
          </div>

          <button
            type="button"
            onClick={() => setScannerOpen(true)}
            aria-label="Scan barcode"
            className="flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-700 transition-colors hover:border-emerald-600 hover:text-emerald-700"
          >
            <ScanLine className="h-5 w-5" />
          </button>
        </div>

        {categories.length > 0 ? (
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
            <button
              type="button"
              onClick={() => setSelectedCategory(null)}
              className={[
                "min-h-[36px] shrink-0 rounded-full border px-3.5 text-xs font-semibold transition-colors",
                selectedCategory === null
                  ? "border-emerald-600 bg-emerald-600 text-white"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50",
              ].join(" ")}
            >
              All
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={[
                  "min-h-[36px] shrink-0 rounded-full border px-3.5 text-xs font-semibold transition-colors",
                  selectedCategory === cat.id
                    ? "border-emerald-600 bg-emerald-600 text-white"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50",
                ].join(" ")}
              >
                {cat.name}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {/* Product Grid */}
      <div className="px-3.5 pt-3">
        {error ? (
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-8 text-center">
            <AlertCircle className="h-6 w-6 text-red-600" />
            <p className="text-sm font-medium text-red-800">{error}</p>
            <button
              type="button"
              onClick={() => void loadProducts()}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-red-300 bg-white px-4 text-sm font-semibold text-red-700 hover:bg-red-50"
            >
              <RefreshCw className="h-4 w-4" />
              Retry
            </button>
          </div>
        ) : loading ? (
          <div className="grid grid-cols-2 gap-2.5">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="h-[132px] animate-pulse rounded-2xl border border-slate-200 bg-white p-3"
              >
                <div className="mb-3 h-9 w-9 rounded-xl bg-slate-100" />
                <div className="h-3.5 w-3/4 rounded bg-slate-100" />
                <div className="mt-6 flex justify-between">
                  <div className="h-4 w-16 rounded bg-slate-100" />
                  <div className="h-4 w-10 rounded bg-slate-100" />
                </div>
              </div>
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white px-4 py-12 text-center">
            <p className="text-sm font-semibold text-slate-800">
              No products found
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {debouncedSearch || selectedCategory !== null
                ? "Try clearing your search or category filter."
                : "Add products from the Inventory tab to start selling."}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2.5">
            {products.map((product) => (
              <ProductGridCard
                key={product.id}
                product={product}
                cartQty={cart[product.id]?.quantity ?? 0}
                onAdd={addToCart}
              />
            ))}
          </div>
        )}
      </div>

      <CartBar
        itemCount={cartCount}
        totalCents={cartTotalCents}
        onOpenCheckout={() => setCheckoutOpen(true)}
      />

      <CheckoutDrawer
        open={checkoutOpen}
        items={cartItems}
        onClose={() => setCheckoutOpen(false)}
        onUpdateQty={updateCartQty}
        onRemoveItem={removeCartItem}
        onClearCart={() => setCart({})}
        onCheckoutSuccess={handleCheckoutSuccess}
      />

      <BarcodeScannerModal
        open={scannerOpen}
        onDetected={(code) => void handleBarcodeDetected(code)}
        onClose={() => setScannerOpen(false)}
      />
    </AppShell>
  );
}
