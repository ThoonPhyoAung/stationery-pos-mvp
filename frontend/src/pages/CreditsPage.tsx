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
import { useLanguage } from "../context/LanguageContext";
import { useToast } from "../context/ToastContext";
import type { Sale } from "../types/api";
import {
  formatCents,
  formatDateTime,
  formatMoney,
  toCents,
} from "../utils/format";

export function CreditsPage() {
  const { showToast } = useToast();
  const { t } = useLanguage();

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
        err instanceof ApiError ? err.message : t("credits.loadError"),
      );
    } finally {
      setLoading(false);
    }
  }, [t]);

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
      setCredits((prev) =>
        prev.filter((sale) => sale.id !== confirmTarget.id),
      );
      showToast(
        t("credits.settledToast", {
          name: confirmTarget.customer_name || t("pos.customerFallback"),
          amount: formatMoney(confirmTarget.total_amount),
        }),
        "success",
      );
      setConfirmTarget(null);
    } catch (err) {
      setConfirmTarget(null);
      showToast(
        err instanceof ApiError ? err.message : t("credits.markPaidError"),
        "error",
      );
    } finally {
      setMarkingPaid(false);
    }
  };

  return (
    <AppShell
      title={t("credits.title")}
      subtitle={
        loading
          ? t("credits.loading")
          : credits.length === 1
            ? t("credits.unpaidSingle")
            : t("credits.unpaidPlural", { count: credits.length })
      }
      headerRight={
        <button
          type="button"
          onClick={() => void loadCredits()}
          aria-label={t("common.refresh")}
          className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900"
        >
          <RefreshCw className="h-[18px] w-[18px]" />
        </button>
      }
    >
      <div className="space-y-3 px-3.5 pt-3 md:space-y-4 md:px-4 md:pt-4">
        {/* Outstanding Total Summary */}
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 md:flex md:items-center md:justify-between md:p-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-amber-800 leading-relaxed">
              {t("credits.totalOutstanding")}
            </p>
            <p className="tabular-nums mt-1 text-2xl font-bold tracking-tight text-amber-950 md:text-3xl">
              {loading ? "—" : formatCents(totalOutstandingCents)}
            </p>
          </div>
          {!loading ? (
            <p className="mt-1 text-xs font-semibold text-amber-800 md:mt-0 md:text-sm leading-relaxed">
              {credits.length === 1
                ? t("credits.unpaidSingle")
                : t("credits.unpaidPlural", { count: credits.length })}
            </p>
          ) : null}
        </div>

        {error ? (
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-8 text-center">
            <AlertCircle className="h-6 w-6 text-red-600" />
            <p className="text-sm font-medium text-red-800 leading-relaxed">
              {error}
            </p>
            <button
              type="button"
              onClick={() => void loadCredits()}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-red-300 bg-white px-4 text-sm font-semibold text-red-700 hover:bg-red-50"
            >
              <RefreshCw className="h-4 w-4" />
              {t("common.retry")}
            </button>
          </div>
        ) : loading ? (
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 md:gap-3">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="h-[144px] animate-pulse rounded-2xl border border-slate-200 bg-white p-4"
              />
            ))}
          </div>
        ) : credits.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white px-4 py-12 text-center">
            <CheckCircle2 className="mx-auto mb-2 h-8 w-8 text-emerald-600" />
            <p className="text-sm font-semibold text-slate-900 leading-relaxed">
              {t("credits.emptyTitle")}
            </p>
            <p className="mt-1 text-xs text-slate-500 leading-relaxed">
              {t("credits.emptyHint")}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 md:gap-3">
            {credits.map((sale) => (
              <article
                key={sale.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="truncate text-[15px] font-bold text-slate-900 leading-relaxed">
                        {sale.customer_name || t("credits.unnamedCustomer")}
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
                        <span className="truncate leading-relaxed">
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
                    <p className="mt-2.5 flex items-start gap-1.5 rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs text-slate-600 leading-relaxed">
                      <StickyNote className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                      <span>{sale.note}</span>
                    </p>
                  ) : null}
                </div>

                <button
                  type="button"
                  onClick={() => setConfirmTarget(sale)}
                  className="mt-3 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-bold text-white transition-colors hover:bg-emerald-700 active:scale-[0.99] leading-relaxed"
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{t("credits.markPaid")}</span>
                </button>
              </article>
            ))}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(confirmTarget)}
        title={t("credits.confirmTitle")}
        description={t("credits.confirmDesc", {
          amount: formatMoney(confirmTarget?.total_amount),
          name: confirmTarget?.customer_name || t("credits.thisCustomer"),
        })}
        confirmLabel={t("credits.markPaid")}
        tone="primary"
        loading={markingPaid}
        onConfirm={() => void handleConfirmMarkPaid()}
        onCancel={() => setConfirmTarget(null)}
      />
    </AppShell>
  );
}
