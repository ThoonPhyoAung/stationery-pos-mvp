import { AlertCircle, Plus, X } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";

import { ApiError, inventoryApi } from "../../api/client";
import { useLanguage } from "../../context/LanguageContext";
import type { Product } from "../../types/api";

interface QuickRestockModalProps {
  product: Product | null;
  onClose: () => void;
  onRestocked: (updated: Product, addedQty: number) => void;
}

const PRESETS = [1, 6, 12] as const;

export function QuickRestockModal({
  product,
  onClose,
  onRestocked,
}: QuickRestockModalProps) {
  const { t } = useLanguage();
  const [customQty, setCustomQty] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setCustomQty("");
    setError(null);
  }, [product]);

  if (!product) return null;

  const submitRestock = async (quantity: number) => {
    if (!Number.isInteger(quantity) || quantity < 1) {
      setError(t("restock.errInvalid"));
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const updated = await inventoryApi.restockProduct(product.id, quantity);
      onRestocked(updated, quantity);
      onClose();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : t("restock.errFailed"),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCustomSubmit = (event: FormEvent) => {
    event.preventDefault();
    const parsed = Number(customQty.trim());
    void submitRestock(parsed);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="restock-modal-title"
    >
      <div className="pb-safe w-full max-w-md rounded-t-2xl border border-slate-200 bg-white p-4 shadow-xl sm:rounded-2xl">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h2
              id="restock-modal-title"
              className="text-base font-bold text-slate-900 leading-relaxed"
            >
              {t("restock.title")}
            </h2>
            <p className="mt-0.5 truncate text-sm font-medium text-slate-700 leading-relaxed">
              {product.name}
            </p>
            <p className="tabular-nums text-xs text-slate-500 leading-relaxed">
              {t("restock.currentStock", { count: product.stock_quantity })}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("common.close")}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2">
          {PRESETS.map((qty) => (
            <button
              key={qty}
              type="button"
              disabled={submitting}
              onClick={() => void submitRestock(qty)}
              className="tabular-nums flex min-h-[52px] items-center justify-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 text-base font-bold text-emerald-800 transition-colors hover:bg-emerald-100 disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              {qty}
            </button>
          ))}
        </div>

        <form onSubmit={handleCustomSubmit} className="mt-4">
          <label
            htmlFor="restock-custom-qty"
            className="mb-1.5 block text-xs font-semibold text-slate-600 leading-relaxed"
          >
            {t("restock.customLabel")}
          </label>
          <div className="flex gap-2">
            <input
              id="restock-custom-qty"
              type="number"
              inputMode="numeric"
              min={1}
              step={1}
              value={customQty}
              onChange={(e) => setCustomQty(e.target.value)}
              placeholder={t("restock.customPlaceholder")}
              className="tabular-nums min-h-[44px] flex-1 rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            />
            <button
              type="submit"
              disabled={submitting || !customQty.trim()}
              className="min-h-[44px] shrink-0 rounded-xl bg-emerald-600 px-5 text-sm font-bold text-white transition-colors hover:bg-emerald-700 disabled:bg-slate-300"
            >
              {submitting ? t("restock.adding") : t("common.add")}
            </button>
          </div>
        </form>

        {error ? (
          <div
            role="alert"
            className="mt-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 leading-relaxed"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        ) : null}
      </div>
    </div>
  );
}
