import { X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { useLanguage } from "../../context/LanguageContext";
import type { Sale } from "../../types/api";
import { formatCents, toCents } from "../../utils/format";
import { CheckoutFormContent, type CartEntry } from "./CartPanel";

export type { CartEntry };

interface CheckoutDrawerProps {
  open: boolean;
  items: CartEntry[];
  onClose: () => void;
  onUpdateQty: (productId: number, delta: number) => void;
  onRemoveItem: (productId: number) => void;
  onClearCart: () => void;
  onCheckoutSuccess: (sale: Sale) => void;
}

export function CheckoutDrawer({
  open,
  items,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  onCheckoutSuccess,
}: CheckoutDrawerProps) {
  const { t } = useLanguage();
  const [openCounter, setOpenCounter] = useState(0);

  useEffect(() => {
    if (open) {
      setOpenCounter((c) => c + 1);
    }
  }, [open]);

  const itemCount = useMemo(
    () => items.reduce((sum, entry) => sum + entry.quantity, 0),
    [items],
  );
  const totalCents = useMemo(
    () =>
      items.reduce(
        (sum, entry) =>
          sum + toCents(entry.product.selling_price) * entry.quantity,
        0,
      ),
    [items],
  );

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 md:hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="checkout-drawer-title"
    >
      <div className="pb-safe flex max-h-[90dvh] w-full max-w-lg flex-col rounded-t-3xl border-t border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <div className="min-w-0">
            <h2
              id="checkout-drawer-title"
              className="text-base font-bold text-slate-900 leading-relaxed"
            >
              {t("cart.checkout")}
            </h2>
            <p className="tabular-nums text-xs font-medium text-slate-500 leading-relaxed">
              {t("cart.itemsSummary", {
                count: itemCount,
                total: formatCents(totalCents),
              })}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {items.length > 0 ? (
              <button
                type="button"
                onClick={onClearCart}
                className="min-h-[44px] rounded-xl px-2.5 text-xs font-semibold text-red-600 hover:bg-red-50"
              >
                {t("common.clear")}
              </button>
            ) : null}
            <button
              type="button"
              onClick={onClose}
              aria-label={t("common.close")}
              className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <CheckoutFormContent
          items={items}
          resetSignal={openCounter}
          idPrefix="drawer"
          onUpdateQty={onUpdateQty}
          onRemoveItem={onRemoveItem}
          onCheckoutSuccess={onCheckoutSuccess}
        />
      </div>
    </div>
  );
}
