import {
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  StickyNote,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";

import { ApiError, salesApi } from "../api/client";
import { ConfirmDialog } from "../components/common/ConfirmDialog";
import { AppShell } from "../components/layout/AppShell";
import { useToast } from "../context/ToastContext";
import type { Sale } from "../types/api";
import { formatCents, formatDateTime, formatMoney, toCents } from "../utils/format";

export function CreditsPage() {
  const { showToast } = useToast();

  const [credits, setCredits] = useState<Sale[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<Sale | null>(null);
  const [markingPaid, setMarkingPaid] = useState(false);

  const loadCredits = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await salesApi.listSales({ status: "unpaid" });
      setCredits(data);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Could not load unpaid credit sales.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCredits();
  }, [loadCredits]);

  const totalOutstandingCents = useMemo(
    () => credits.reduce((sum, sale) => sum + toCents(sale.total_amount), 0),
    [credits],
  );

  const handleConfirmMarkPaid = async () => {
    if (!confirmTarget) return;
    setMarkingPaid(true);
    try {
      await salesApi.markPaid(confirmTarget.id);
      setCredits((prev) => prev.filter((sale) => sale.id !== confirmTarget.id));
      showToast(
        `Settled ${confirmTarget.customer_name || "customer"} (${formatMoney(confirmTarget.total_amount)})`,
        "success",
      );
      setConfirmTarget(null);
    } catch (err) {
      setConfirmTarget(null);
      showToast(
        err instanceof ApiError
          ? err.message
          : "Failed to mark sale as paid.",
        "error",
      );
    } finally {
      setMarkingPaid(false);
    }
  };

  return (
    <AppShell
      title="Credits"
      subtitle={
        loading
          ? "Loading ledger..."
          : `${credits.length} unpaid ${credits.length === 1 ? "account" : "accounts"}`
      }
      headerRight={
        <button
          type="button"
          onClick={() => void loadCredits()}
          aria-label="Refresh credit ledger"
          className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900"
        >
          <RefreshCw className="h-[18px] w-[18px]" />
        </button>
      }
    >
      <div className="space-y-3 px-3.5 pt-3">
        {/* Outstanding Total Summary */}
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-amber-800">
            Total Outstanding Credit
          </p>
          <p className="tabular-nums mt-1 text-2xl font-bold tracking-tight text-amber-950">
            {loading ? "—" : formatCents(totalOutstandingCents)}
          </p>
        </div>

        {error ? (
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-8 text-center">
            <AlertCircle className="h-6 w-6 text-red-600" />
            <p className="text-sm font-medium text-red-800">{error}</p>
            <button
              type="button"
              onClick={() => void loadCredits()}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-red-300 bg-white px-4 text-sm font-semibold text-red-700 hover:bg-red-50"
            >
              <RefreshCw className="h-4 w-4" />
              Retry
            </button>
          </div>
        ) : loading ? (
          <div className="space-y-2.5">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div
                key={idx}
                className="h-[132px] animate-pulse rounded-2xl border border-slate-200 bg-white p-4"
              />
            ))}
          </div>
        ) : credits.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white px-4 py-12 text-center">
            <CheckCircle2 className="mx-auto mb-2 h-8 w-8 text-emerald-600" />
            <p className="text-sm font-semibold text-slate-900">
              All credit accounts are settled
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Unpaid credit sales will appear here until marked as paid.
            </p>
          </div>
        ) : (
          credits.map((sale) => (
            <article
              key={sale.id}
              className="rounded-2xl border border-slate-200 bg-white p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="truncate text-[15px] font-bold text-slate-900">
                    {sale.customer_name || "Unnamed customer"}
                  </h2>
                  <p className="mt-0.5 text-xs font-medium text-slate-500">
                    {formatDateTime(sale.created_at)}
                  </p>
                </div>
                <span className="tabular-nums shrink-0 text-[16px] font-bold text-amber-800">
                  {formatMoney(sale.total_amount)}
                </span>
              </div>

              <ul className="mt-3 space-y-1 border-t border-slate-100 pt-2.5 text-xs text-slate-600">
                {sale.items.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-2"
                  >
                    <span className="truncate">
                      <span className="tabular-nums font-semibold text-slate-800">
                        {item.quantity}×
                      </span>{" "}
                      {item.product_name}
                    </span>
                    <span className="tabular-nums shrink-0 font-medium text-slate-700">
                      {formatMoney(item.subtotal)}
                    </span>
                  </li>
                ))}
              </ul>

              {sale.note ? (
                <p className="mt-2.5 flex items-start gap-1.5 rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs text-slate-600">
                  <StickyNote className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                  <span>{sale.note}</span>
                </p>
              ) : null}

              <button
                type="button"
                onClick={() => setConfirmTarget(sale)}
                className="mt-3 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-bold text-white transition-colors hover:bg-emerald-700 active:scale-[0.99]"
              >
                <CheckCircle2 className="h-4 w-4" />
                Mark as Paid
              </button>
            </article>
          ))
        )}
      </div>

      <ConfirmDialog
        open={Boolean(confirmTarget)}
        title="Mark credit as paid?"
        description={`Confirm full payment of ${formatMoney(confirmTarget?.total_amount)} from ${confirmTarget?.customer_name || "this customer"}.`}
        confirmLabel="Mark as Paid"
        tone="primary"
        loading={markingPaid}
        onConfirm={() => void handleConfirmMarkPaid()}
        onCancel={() => setConfirmTarget(null)}
      />
    </AppShell>
  );
}
