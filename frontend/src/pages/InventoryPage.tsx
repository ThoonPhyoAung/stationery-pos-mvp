import {
  AlertCircle,
  AlertTriangle,
  Package,
  PackagePlus,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { ApiError, inventoryApi } from "../api/client";
import { ProductFormModal } from "../components/inventory/ProductFormModal";
import { QuickRestockModal } from "../components/inventory/QuickRestockModal";
import { AppShell } from "../components/layout/AppShell";
import { useLanguage } from "../context/LanguageContext";
import { useToast } from "../context/ToastContext";
import type { Category, Product } from "../types/api";
import { formatMoney } from "../utils/format";

type StockFilter = "all" | "low";

export function InventoryPage() {
  const { showToast } = useToast();
  const { t } = useLanguage();

  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [filter, setFilter] = useState<StockFilter>("all");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [restockTarget, setRestockTarget] = useState<Product | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 200);
    return () => window.clearTimeout(timer);
  }, [search]);

  const loadCategories = useCallback(async () => {
    try {
      const data = await inventoryApi.listCategories();
      setCategories(data);
    } catch {
      // handled silently; products fetch shows errors
    }
  }, []);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await inventoryApi.listProducts({
        search: debouncedSearch || undefined,
        low_stock: filter === "low",
      });
      setProducts(data);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : t("inventory.loadError"),
      );
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, filter, t]);

  useEffect(() => {
    void loadCategories();
  }, [loadCategories]);

  useEffect(() => {
    void loadProducts();
  }, [loadProducts]);

  const openAddModal = () => {
    setEditingProduct(null);
    setFormOpen(true);
  };

  const openEditModal = (product: Product) => {
    setEditingProduct(product);
    setFormOpen(true);
  };

  const handleRestocked = (updated: Product, addedQty: number) => {
    setProducts((prev) => {
      if (
        filter === "low" &&
        updated.stock_quantity > updated.low_stock_threshold
      ) {
        return prev.filter((item) => item.id !== updated.id);
      }
      return prev.map((item) => (item.id === updated.id ? updated : item));
    });
    showToast(
      t("inventory.restockedToast", {
        qty: addedQty,
        name: updated.name,
        stock: updated.stock_quantity,
      }),
      "success",
    );
  };

  const handleSaved = (saved: Product, isNew: boolean) => {
    showToast(
      isNew
        ? t("inventory.createdToast", { name: saved.name })
        : t("inventory.updatedToast", { name: saved.name }),
      "success",
    );
    void loadProducts();
  };

  const handleDeleted = (productId: number) => {
    setProducts((prev) => prev.filter((item) => item.id !== productId));
    showToast(t("inventory.archivedToast"), "info");
  };

  const handleCategoryCreated = (category: Category) => {
    setCategories((prev) =>
      [...prev, category].sort((a, b) => a.name.localeCompare(b.name)),
    );
    showToast(
      t("inventory.categoryAddedToast", { name: category.name }),
      "success",
    );
  };

  return (
    <AppShell
      title={t("inventory.title")}
      subtitle={
        loading
          ? t("inventory.loadingStock")
          : t("inventory.productCount", { count: products.length })
      }
      headerRight={
        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-emerald-600 px-3 text-xs font-bold text-white transition-colors hover:bg-emerald-700 leading-relaxed"
        >
          <Plus className="h-4 w-4 shrink-0" />
          <span>{t("common.add")}</span>
        </button>
      }
    >
      {/* Search & Filter Toggle */}
      <div className="sticky top-[56px] z-20 space-y-2.5 border-b border-slate-200 bg-[#f8fafc] px-3.5 pb-3 pt-3 md:flex md:items-center md:justify-between md:gap-3 md:space-y-0 md:px-4">
        <div className="relative md:max-w-md md:flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("inventory.searchPlaceholder")}
            aria-label={t("inventory.searchAria")}
            className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white pl-9 pr-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
          />
          {search ? (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label={t("common.clearSearch")}
              className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          ) : null}
        </div>

        <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-200/70 p-1 md:w-72 md:shrink-0">
          <button
            type="button"
            onClick={() => setFilter("all")}
            className={[
              "min-h-[38px] rounded-lg px-2 text-xs font-bold transition-colors leading-relaxed",
              filter === "all"
                ? "bg-white text-slate-900 shadow-sm"
                : "text-slate-600 hover:text-slate-900",
            ].join(" ")}
          >
            {t("inventory.allStock")}
          </button>
          <button
            type="button"
            onClick={() => setFilter("low")}
            className={[
              "inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-bold transition-colors leading-relaxed",
              filter === "low"
                ? "bg-white text-amber-800 shadow-sm"
                : "text-slate-600 hover:text-slate-900",
            ].join(" ")}
          >
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span>{t("inventory.lowStock")}</span>
          </button>
        </div>
      </div>

      {/* Product Grid / List */}
      <div className="px-3.5 pt-3 md:px-4 md:pt-4">
        {error ? (
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-8 text-center">
            <AlertCircle className="h-6 w-6 text-red-600" />
            <p className="text-sm font-medium text-red-800 leading-relaxed">
              {error}
            </p>
            <button
              type="button"
              onClick={() => void loadProducts()}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-red-300 bg-white px-4 text-sm font-semibold text-red-700 hover:bg-red-50"
            >
              <RefreshCw className="h-4 w-4" />
              {t("common.retry")}
            </button>
          </div>
        ) : loading ? (
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:grid-cols-3 md:gap-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="h-[92px] animate-pulse rounded-2xl border border-slate-200 bg-white p-3.5"
              />
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white px-4 py-12 text-center">
            <p className="text-sm font-semibold text-slate-800 leading-relaxed">
              {filter === "low"
                ? t("inventory.emptyLowTitle")
                : t("inventory.emptySearchTitle")}
            </p>
            <p className="mt-1 text-xs text-slate-500 leading-relaxed">
              {filter === "low"
                ? t("inventory.emptyLowHint")
                : t("inventory.emptySearchHint")}
            </p>
            {filter === "all" && !debouncedSearch ? (
              <button
                type="button"
                onClick={openAddModal}
                className="mt-4 inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-emerald-600 px-4 text-sm font-bold text-white hover:bg-emerald-700"
              >
                <PackagePlus className="h-4 w-4" />
                {t("inventory.addProduct")}
              </button>
            ) : null}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:grid-cols-3 md:gap-3">
            {products.map((product) => {
              const isOut = product.stock_quantity === 0;
              const isLow =
                !isOut && product.stock_quantity <= product.low_stock_threshold;

              return (
                <div
                  key={product.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 transition-colors hover:border-slate-300"
                >
                  <button
                    type="button"
                    onClick={() => openEditModal(product)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    {product.image_url ? (
                      <img
                        src={product.image_url}
                        alt={product.name}
                        loading="lazy"
                        className="h-12 w-12 shrink-0 rounded-xl border border-slate-100 object-cover"
                      />
                    ) : (
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-400">
                        <Package className="h-5 w-5" />
                      </span>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <p className="truncate text-[14.5px] font-bold text-slate-900 leading-relaxed">
                          {product.name}
                        </p>
                        <Pencil className="h-3.5 w-3.5 shrink-0 text-slate-300" />
                      </div>
                      <p className="mt-0.5 truncate text-xs font-medium text-slate-500 leading-relaxed">
                        {product.category_name}
                        {product.barcode ? ` · ${product.barcode}` : ""}
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-2">
                        <span className="tabular-nums text-sm font-bold text-slate-900">
                          {formatMoney(product.selling_price)}
                        </span>
                        <span
                          className={[
                            "tabular-nums inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-bold leading-relaxed",
                            isOut
                              ? "bg-red-100 text-red-700"
                              : isLow
                                ? "bg-amber-100 text-amber-800"
                                : "bg-slate-100 text-slate-700",
                          ].join(" ")}
                        >
                          {isOut
                            ? t("inventory.outOfStock")
                            : t("inventory.inStock", {
                                count: product.stock_quantity,
                              })}
                        </span>
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setRestockTarget(product)}
                    className="flex min-h-[44px] shrink-0 items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 text-xs font-bold text-emerald-800 transition-colors hover:bg-emerald-100 active:scale-[0.98] leading-relaxed"
                  >
                    <Plus className="h-4 w-4 shrink-0" />
                    <span>{t("inventory.restock")}</span>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <QuickRestockModal
        product={restockTarget}
        onClose={() => setRestockTarget(null)}
        onRestocked={handleRestocked}
      />

      <ProductFormModal
        open={formOpen}
        product={editingProduct}
        categories={categories}
        onClose={() => setFormOpen(false)}
        onSaved={handleSaved}
        onDeleted={handleDeleted}
        onCategoryCreated={handleCategoryCreated}
      />
    </AppShell>
  );
}
