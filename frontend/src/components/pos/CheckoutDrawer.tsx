import {
  AlertCircle,
  Banknote,
  BookUser,
  Minus,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";

import { ApiError, salesApi } from "../../api/client";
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
  const [saleType, setSaleType] = useState<SaleType>("CASH");
  const [amountReceived, setAmountReceived] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const totalCents = useMemo(
    () =>
      items.reduce(
        (sum, entry) => sum + toCents(entry.product.selling_price) * entry.quantity,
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

  useEffect(() => {
    if (open) {
      setError(null);
      setAmountReceived((prev) => (prev ? prev : totalCents > 0 ? fromCents(totalCents) : ""));
    } else {
      setSaleType("CASH");
      setAmountReceived("");
      setCustomerName("");
      setNote("");
      setError(null);
    }
  }, [open, totalCents]);

  if (!open) return null;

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
      setError("Add at least one item before checking out.");
      return;
    }

    if (saleType === "CASH") {
      if (!isValidDecimalInput(amountReceived)) {
        setError("Enter a valid cash amount received.");
        return;
      }
      if (toCents(amountReceived) < totalCents) {
        setError("Amount received is less than the total due.");
        return;
      }
    } else if (!customerName.trim()) {
      setError("Customer name is required for credit sales.");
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
      onCheckoutSuccess(sale);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Checkout failed. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50"
      role="dialog"
      aria-modal="true"
      aria-labelledby="checkout-drawer-title"
    >
      <div className="pb-safe flex max-h-[90dvh] w-full max-w-md flex-col rounded-t-3xl border-t border-slate-200 bg-white shadow-2xl">
        {/* Handle + Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <div>
            <h2
              id="checkout-drawer-title"
              className="text-base font-bold text-slate-900"
            >
              Checkout
            </h2>
            <p className="tabular-nums text-xs font-medium text-slate-500">
              {items.reduce((s, e) => s + e.quantity, 0)} items · Total{" "}
              {formatCents(totalCents)}
            </p>
          </div>
          <div className="flex items-center gap-1">
            {items.length > 0 ? (
              <button
                type="button"
                onClick={onClearCart}
                className="min-h-[44px] rounded-xl px-2.5 text-xs font-semibold text-red-600 hover:bg-red-50"
              >
                Clear
              </button>
            ) : null}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close checkout"
              className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          {/* Scrollable content */}
          <div className="flex-1 space-y-4 overflow-y-auto px-4 py-3.5">
            {/* Cart Items */}
            {items.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">
                Your cart is empty.
              </p>
            ) : (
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
                        <p className="truncate text-sm font-semibold text-slate-900">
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
                        <span className="tabular-nums w-8 text-center text-sm font-bold text-slate-900">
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
            )}

            {/* Payment Mode Switch */}
            <div>
              <span className="mb-1.5 block text-xs font-semibold text-slate-600">
                Payment method
              </span>
              <div className="grid grid-cols-2 gap-2 rounded-2xl bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setSaleType("CASH");
                    setError(null);
                  }}
                  className={[
                    "flex min-h-[44px] items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-colors",
                    saleType === "CASH"
                      ? "bg-white text-emerald-700 shadow-sm ring-1 ring-slate-200"
                      : "text-slate-600 hover:text-slate-900",
                  ].join(" ")}
                >
                  <Banknote className="h-4 w-4" />
                  Cash
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSaleType("CREDIT");
                    setError(null);
                  }}
                  className={[
                    "flex min-h-[44px] items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-colors",
                    saleType === "CREDIT"
                      ? "bg-white text-amber-700 shadow-sm ring-1 ring-amber-200"
                      : "text-slate-600 hover:text-slate-900",
                  ].join(" ")}
                >
                  <BookUser className="h-4 w-4" />
                  Credit
                </button>
              </div>
            </div>

            {saleType === "CASH" ? (
              <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-3.5">
                <div>
                  <label
                    htmlFor="amount-received"
                    className="mb-1.5 block text-xs font-semibold text-slate-600"
                  >
                    Amount received
                  </label>
                  <input
                    id="amount-received"
                    type="text"
                    inputMode="decimal"
                    value={amountReceived}
                    onChange={(e) => setAmountReceived(e.target.value)}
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
                          onClick={() => setAmountReceived(fromCents(presetCents))}
                          className={[
                            "tabular-nums min-h-[40px] rounded-xl border px-1.5 text-xs font-semibold transition-colors",
                            isSelected
                              ? "border-emerald-600 bg-emerald-50 text-emerald-800"
                              : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100",
                          ].join(" ")}
                        >
                          {isExact ? "Exact" : formatCents(presetCents)}
                        </button>
                      );
                    })}
                  </div>
                ) : null}

                <div className="flex items-center justify-between border-t border-slate-100 pt-2.5">
                  <span className="text-sm font-semibold text-slate-600">
                    Change due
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
                        ? `Short ${formatCents(Math.abs(changeCents))}`
                        : formatCents(changeCents)}
                  </span>
                </div>
              </div>
            ) : (
              <div className="space-y-3 rounded-2xl border border-amber-200 bg-amber-50/60 p-3.5">
                <div>
                  <label
                    htmlFor="credit-customer-name"
                    className="mb-1.5 block text-xs font-semibold text-amber-900"
                  >
                    Customer name <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="credit-customer-name"
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Who is taking this on credit?"
                    className="min-h-[44px] w-full rounded-xl border border-amber-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-600/20"
                  />
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="sale-note"
                className="mb-1.5 block text-xs font-semibold text-slate-600"
              >
                Note (optional)
              </label>
              <input
                id="sale-note"
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Receipt note, phone, or pickup detail"
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>

            {error ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm font-medium text-red-700"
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
                "tabular-nums min-h-[50px] w-full rounded-2xl text-[15px] font-bold text-white transition-colors disabled:bg-slate-300",
                saleType === "CREDIT"
                  ? "bg-amber-600 hover:bg-amber-700"
                  : "bg-emerald-600 hover:bg-emerald-700",
              ].join(" ")}
            >
              {submitting
                ? "Completing sale..."
                : saleType === "CREDIT"
                  ? `Record Credit · ${formatCents(totalCents)}`
                  : `Complete Cash Sale · ${formatCents(totalCents)}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
