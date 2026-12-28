import {
  AlertCircle,
  Banknote,
  BookUser,
  Minus,
  Plus,
  ShoppingCart,
  Trash2,
} from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";

import { ApiError, salesApi } from "../../api/client";
import { useLanguage } from "../../context/LanguageContext";
import type { Product, Sale, SaleType } from "../../types/api";
import {
  formatCents,
  fromCents,
  getQuickCashPresets,
  isValidDecimalInput,
  normalizeDecimal,
  toCents,
} from "../../utils/format";

export interface CartEntry {
  product: Product;
  quantity: number;
}

export interface CheckoutFormContentProps {
  items: CartEntry[];
  /** Pass a token that increments when resetting form state (e.g. drawer open/close). */
  resetSignal?: number;
  /** Used to keep input IDs unique when drawer and panel both exist in the tree. */
  idPrefix: string;
  onUpdateQty: (productId: number, delta: number) => void;
  onRemoveItem: (productId: number) => void;
  onCheckoutSuccess: (sale: Sale) => void;
}

export function CheckoutFormContent({
  items,
  resetSignal = 0,
  idPrefix,
  onUpdateQty,
  onRemoveItem,
  onCheckoutSuccess,
}: CheckoutFormContentProps) {
  const { t } = useLanguage();

  const [saleType, setSaleType] = useState<SaleType>("CASH");
  const [amountReceived, setAmountReceived] = useState("");
  const [amountEdited, setAmountEdited] = useState(false);
  const [customerName, setCustomerName] = useState("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const totalCents = useMemo(
    () =>
      items.reduce(
        (sum, entry) =>
          sum + toCents(entry.product.selling_price) * entry.quantity,
        0,
      ),
    [items],
  );

  const quickCashPresets = useMemo(
    () => getQuickCashPresets(totalCents),
    [totalCents],
  );

  const receivedCents = useMemo(
    () => (isValidDecimalInput(amountReceived) ? toCents(amountReceived) : null),
    [amountReceived],
  );

  const changeCents =
    receivedCents !== null ? receivedCents - totalCents : null;

  // Keep default cash tendered synced with cart total until user manually edits it
  useEffect(() => {
    if (items.length === 0) {
      setSaleType("CASH");
      setAmountReceived("");
      setAmountEdited(false);
      setCustomerName("");
      setNote("");
      setError(null);
      return;
    }
    if (!amountEdited) {
      setAmountReceived(totalCents > 0 ? fromCents(totalCents) : "");
    }
  }, [items.length, totalCents, amountEdited]);

  useEffect(() => {
    if (resetSignal > 0) {
      setError(null);
      setAmountEdited(false);
      setAmountReceived(totalCents > 0 ? fromCents(totalCents) : "");
    }
  }, [resetSignal, totalCents]);

  const canSubmit = (() => {
    if (items.length === 0 || submitting) return false;
    if (saleType === "CASH") {
      return receivedCents !== null && receivedCents >= totalCents;
    }
    return customerName.trim().length > 0;
  })();

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    if (items.length === 0) {
      setError(t("cart.errEmpty"));
      return;
    }

    if (saleType === "CASH") {
      if (!isValidDecimalInput(amountReceived)) {
        setError(t("cart.errInvalidCash"));
        return;
      }
      if (toCents(amountReceived) < totalCents) {
        setError(t("cart.errShortCash"));
        return;
      }
    } else if (!customerName.trim()) {
      setError(t("cart.errCustomerRequired"));
      return;
    }

    setSubmitting(true);
    try {
      const sale = await salesApi.checkout({
        sale_type: saleType,
        amount_received:
          saleType === "CASH" ? normalizeDecimal(amountReceived) : null,
        customer_name: saleType === "CREDIT" ? customerName.trim() : "",
        note: note.trim(),
        items: items.map((entry) => ({
          product_id: entry.product.id,
          quantity: entry.quantity,
        })),
      });
      setSaleType("CASH");
      setAmountReceived("");
      setAmountEdited(false);
      setCustomerName("");
      setNote("");
      onCheckoutSuccess(sale);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t("cart.errFailed"));
    } finally {
      setSubmitting(false);
    }
  };

  if (items.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-6 py-12 text-center">
        <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
          <ShoppingCart className="h-5 w-5" />
        </span>
        <p className="text-sm font-semibold text-slate-800 leading-relaxed">
          {t("cart.emptyTitle")}
        </p>
        <p className="mt-1 text-xs text-slate-500 leading-relaxed">
          {t("cart.emptyHint")}
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
      <div className="flex-1 space-y-4 overflow-y-auto px-4 py-3.5">
        <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-slate-50/50">
          {items.map(({ product, quantity }) => {
            const unitCents = toCents(product.selling_price);
            const maxStock = product.stock_quantity;

            return (
              <li
                key={product.id}
                className="flex items-center justify-between gap-2.5 px-3 py-2.5"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-slate-900 leading-relaxed">
                    {product.name}
                  </p>
                  <p className="tabular-nums text-xs text-slate-500">
                    {formatCents(unitCents)} × {quantity} ={" "}
                    <span className="font-semibold text-slate-800">
                      {formatCents(unitCents * quantity)}
                    </span>
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onUpdateQty(product.id, -1)}
                    aria-label={`Decrease quantity of ${product.name}`}
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="tabular-nums w-7 text-center text-sm font-bold text-slate-900">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    disabled={quantity >= maxStock}
                    onClick={() => onUpdateQty(product.id, 1)}
                    aria-label={`Increase quantity of ${product.name}`}
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveItem(product.id)}
                    aria-label={`Remove ${product.name}`}
                    className="ml-0.5 flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>

        {/* Payment Mode Switch */}
        <div>
          <span className="mb-1.5 block text-xs font-semibold text-slate-600 leading-relaxed">
            {t("cart.paymentMethod")}
          </span>
          <div className="grid grid-cols-2 gap-2 rounded-2xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                setSaleType("CASH");
                setError(null);
              }}
              className={[
                "flex min-h-[44px] items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-colors leading-relaxed",
                saleType === "CASH"
                  ? "bg-white text-emerald-700 shadow-sm ring-1 ring-slate-200"
                  : "text-slate-600 hover:text-slate-900",
              ].join(" ")}
            >
              <Banknote className="h-4 w-4 shrink-0" />
              {t("cart.cash")}
            </button>
            <button
              type="button"
              onClick={() => {
                setSaleType("CREDIT");
                setError(null);
              }}
              className={[
                "flex min-h-[44px] items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-colors leading-relaxed",
                saleType === "CREDIT"
                  ? "bg-white text-amber-700 shadow-sm ring-1 ring-amber-200"
                  : "text-slate-600 hover:text-slate-900",
              ].join(" ")}
            >
              <BookUser className="h-4 w-4 shrink-0" />
              {t("cart.credit")}
            </button>
          </div>
        </div>

        {saleType === "CASH" ? (
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-3.5">
            <div>
              <label
                htmlFor={`${idPrefix}-amount-received`}
                className="mb-1.5 block text-xs font-semibold text-slate-600 leading-relaxed"
              >
                {t("cart.amountReceived")}
              </label>
              <input
                id={`${idPrefix}-amount-received`}
                type="text"
                inputMode="decimal"
                value={amountReceived}
                onChange={(e) => {
                  setAmountEdited(true);
                  setAmountReceived(e.target.value);
                }}
                placeholder={fromCents(totalCents)}
                className="tabular-nums min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-lg font-bold text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>

            {quickCashPresets.length > 0 ? (
              <div className="grid grid-cols-4 gap-1.5">
                {quickCashPresets.map((presetCents) => {
                  const isExact = presetCents === totalCents;
                  const isSelected = receivedCents === presetCents;
                  return (
                    <button
                      key={presetCents}
                      type="button"
                      onClick={() => {
                        setAmountEdited(true);
                        setAmountReceived(fromCents(presetCents));
                      }}
                      className={[
                        "tabular-nums min-h-[40px] rounded-xl border px-1.5 text-xs font-semibold transition-colors leading-relaxed",
                        isSelected
                          ? "border-emerald-600 bg-emerald-50 text-emerald-800"
                          : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100",
                      ].join(" ")}
                    >
                      {isExact ? t("cart.exact") : formatCents(presetCents)}
                    </button>
                  );
                })}
              </div>
            ) : null}

            <div className="flex items-center justify-between border-t border-slate-100 pt-2.5">
              <span className="text-sm font-semibold text-slate-600 leading-relaxed">
                {t("cart.changeDue")}
              </span>
              <span
                className={[
                  "tabular-nums text-lg font-bold",
                  changeCents !== null && changeCents < 0
                    ? "text-red-600"
                    : "text-emerald-700",
                ].join(" ")}
              >
                {changeCents === null
                  ? "—"
                  : changeCents < 0
                    ? t("cart.shortAmount", {
                        amount: formatCents(Math.abs(changeCents)),
                      })
                    : formatCents(changeCents)}
              </span>
            </div>
          </div>
        ) : (
          <div className="space-y-3 rounded-2xl border border-amber-200 bg-amber-50/60 p-3.5">
            <div>
              <label
                htmlFor={`${idPrefix}-credit-customer`}
                className="mb-1.5 block text-xs font-semibold text-amber-900 leading-relaxed"
              >
                {t("cart.customerName")} <span className="text-red-600">*</span>
              </label>
              <input
                id={`${idPrefix}-credit-customer`}
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder={t("cart.customerPlaceholder")}
                className="min-h-[44px] w-full rounded-xl border border-amber-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-600/20"
              />
            </div>
          </div>
        )}

        <div>
          <label
            htmlFor={`${idPrefix}-sale-note`}
            className="mb-1.5 block text-xs font-semibold text-slate-600 leading-relaxed"
          >
            {t("cart.noteLabel")}
          </label>
          <input
            id={`${idPrefix}-sale-note`}
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={t("cart.notePlaceholder")}
            className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
          />
        </div>

        {error ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm font-medium text-red-700 leading-relaxed"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        ) : null}
      </div>

      {/* Sticky Submit Footer */}
      <div className="border-t border-slate-200 bg-white px-4 py-3">
        <button
          type="submit"
          disabled={!canSubmit}
          className={[
            "tabular-nums min-h-[50px] w-full rounded-2xl px-3 text-[15px] font-bold text-white transition-colors disabled:bg-slate-300 leading-relaxed",
            saleType === "CREDIT"
              ? "bg-amber-600 hover:bg-amber-700"
              : "bg-emerald-600 hover:bg-emerald-700",
          ].join(" ")}
        >
          {submitting
            ? t("cart.completing")
            : saleType === "CREDIT"
              ? t("cart.recordCredit", { total: formatCents(totalCents) })
              : t("cart.completeCash", { total: formatCents(totalCents) })}
        </button>
      </div>
    </form>
  );
}

interface CartPanelProps {
  items: CartEntry[];
  onUpdateQty: (productId: number, delta: number) => void;
  onRemoveItem: (productId: number) => void;
  onClearCart: () => void;
  onCheckoutSuccess: (sale: Sale) => void;
}

export function CartPanel({
  items,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  onCheckoutSuccess,
}: CartPanelProps) {
  const { t } = useLanguage();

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

  return (
    <aside
      aria-label={t("cart.currentOrder")}
      className="hidden md:sticky md:top-[56px] md:flex md:h-[calc(100dvh-56px)] md:w-80 lg:w-96 md:shrink-0 md:flex-col md:border-l md:border-slate-200 md:bg-white"
    >
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
        <div className="min-w-0">
          <h2 className="text-base font-bold text-slate-900 leading-relaxed">
            {t("cart.currentOrder")}
          </h2>
          <p className="tabular-nums text-xs font-medium text-slate-500 leading-relaxed">
            {t("cart.itemsSummary", {
              count: itemCount,
              total: formatCents(totalCents),
            })}
          </p>
        </div>
        {items.length > 0 ? (
          <button
            type="button"
            onClick={onClearCart}
            className="min-h-[40px] shrink-0 rounded-xl px-2.5 text-xs font-semibold text-red-600 hover:bg-red-50"
          >
            {t("common.clear")}
          </button>
        ) : null}
      </div>

      <CheckoutFormContent
        items={items}
        idPrefix="panel"
        onUpdateQty={onUpdateQty}
        onRemoveItem={onRemoveItem}
        onCheckoutSuccess={onCheckoutSuccess}
      />
    </aside>
  );
}
