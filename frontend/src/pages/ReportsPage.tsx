import { AlertCircle, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { ApiError, salesApi } from "../api/client";
import { AppShell } from "../components/layout/AppShell";
import { useLanguage } from "../context/LanguageContext";
import type { TranslationKey } from "../i18n/translations";
import type { ReportPeriod, Sale, SalesReport } from "../types/api";
import {
  formatMoney,
  formatShortDate,
  formatTime,
  getCurrentMonthString,
  getCurrentYearString,
  getTodayDateString,
} from "../utils/format";

const PERIODS: Array<{ value: ReportPeriod; labelKey: TranslationKey }> = [
  { value: "daily", labelKey: "reports.daily" },
  { value: "monthly", labelKey: "reports.monthly" },
  { value: "yearly", labelKey: "reports.yearly" },
];

export function ReportsPage() {
  const { t } = useLanguage();

  const [period, setPeriod] = useState<ReportPeriod>("daily");
  const [selectedDate, setSelectedDate] = useState(getTodayDateString);
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthString);
  const [selectedYear, setSelectedYear] = useState(getCurrentYearString);

  const [report, setReport] = useState<SalesReport | null>(null);
  const [sales, setSales] = useState<Sale[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const reportParams =
        period === "daily"
          ? { period, date: selectedDate }
          : period === "monthly"
            ? { period, month: selectedMonth }
            : { period, year: selectedYear };

      const salesParams =
        period === "daily"
          ? { date: selectedDate }
          : period === "monthly"
            ? { month: selectedMonth }
            : { year: selectedYear };

      const [reportData, salesData] = await Promise.all([
        salesApi.getReport(reportParams),
        salesApi.listSales(salesParams),
      ]);

      setReport(reportData);
      setSales(salesData);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : t("reports.loadError"),
      );
    } finally {
      setLoading(false);
    }
  }, [period, selectedDate, selectedMonth, selectedYear, t]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  return (
    <AppShell
      title={t("reports.title")}
      subtitle={
        report
          ? report.sale_count === 1
            ? t("reports.salesSingle")
            : t("reports.salesPlural", { count: report.sale_count })
          : t("reports.subtitleFallback")
      }
      headerRight={
        <button
          type="button"
          onClick={() => void loadData()}
          aria-label={t("common.refresh")}
          className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900"
        >
          <RefreshCw className="h-[18px] w-[18px]" />
        </button>
      }
    >
      <div className="space-y-4 px-3.5 pt-3 md:px-4 md:pt-4">
        {/* Period Switcher + Date Picker */}
        <div className="space-y-2.5 rounded-2xl border border-slate-200 bg-white p-3 md:flex md:items-center md:justify-between md:gap-3 md:space-y-0">
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 md:w-80 md:shrink-0">
            {PERIODS.map(({ value, labelKey }) => (
              <button
                key={value}
                type="button"
                onClick={() => setPeriod(value)}
                className={[
                  "min-h-[38px] rounded-lg px-2 text-xs font-bold transition-colors leading-relaxed",
                  period === value
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600 hover:text-slate-900",
                ].join(" ")}
              >
                {t(labelKey)}
              </button>
            ))}
          </div>

          <div className="md:w-56">
            {period === "daily" ? (
              <input
                type="date"
                aria-label={t("reports.selectDate")}
                value={selectedDate}
                onChange={(e) =>
                  e.target.value && setSelectedDate(e.target.value)
                }
                className="tabular-nums min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            ) : period === "monthly" ? (
              <input
                type="month"
                aria-label={t("reports.selectMonth")}
                value={selectedMonth}
                onChange={(e) =>
                  e.target.value && setSelectedMonth(e.target.value)
                }
                className="tabular-nums min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            ) : (
              <input
                type="number"
                aria-label={t("reports.selectYear")}
                inputMode="numeric"
                min={2000}
                max={2100}
                value={selectedYear}
                onChange={(e) => {
                  const val = e.target.value;
                  if (/^\d{0,4}$/.test(val)) {
                    setSelectedYear(val);
                  }
                }}
                onBlur={() => {
                  if (!/^\d{4}$/.test(selectedYear)) {
                    setSelectedYear(getCurrentYearString());
                  }
                }}
                placeholder="YYYY"
                className="tabular-nums min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            )}
          </div>
        </div>

        {error ? (
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-8 text-center">
            <AlertCircle className="h-6 w-6 text-red-600" />
            <p className="text-sm font-medium text-red-800 leading-relaxed">
              {error}
            </p>
            <button
              type="button"
              onClick={() => void loadData()}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-red-300 bg-white px-4 text-sm font-semibold text-red-700 hover:bg-red-50"
            >
              <RefreshCw className="h-4 w-4" />
              {t("common.retry")}
            </button>
          </div>
        ) : (
          <>
            {/* 4 KPI Summary Cards */}
            <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4 md:gap-3">
              <div className="rounded-2xl border border-slate-200 bg-white p-3.5 md:p-4">
                <p className="text-xs font-semibold text-slate-500 leading-relaxed">
                  {t("reports.totalSales")}
                </p>
                <p className="tabular-nums mt-1.5 text-lg font-bold tracking-tight text-slate-900 md:text-xl">
                  {loading || !report ? "—" : formatMoney(report.total_sales)}
                </p>
              </div>

              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5 md:p-4">
                <p className="text-xs font-semibold text-emerald-800 leading-relaxed">
                  {t("reports.cashCollected")}
                </p>
                <p className="tabular-nums mt-1.5 text-lg font-bold tracking-tight text-emerald-950 md:text-xl">
                  {loading || !report
                    ? "—"
                    : formatMoney(report.cash_collected)}
                </p>
              </div>

              <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-3.5 md:p-4">
                <p className="text-xs font-semibold text-amber-800 leading-relaxed">
                  {t("reports.creditOutstanding")}
                </p>
                <p className="tabular-nums mt-1.5 text-lg font-bold tracking-tight text-amber-950 md:text-xl">
                  {loading || !report
                    ? "—"
                    : formatMoney(report.credit_outstanding)}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-3.5 md:p-4">
                <p className="text-xs font-semibold text-slate-500 leading-relaxed">
                  {t("reports.estimatedProfit")}
                </p>
                <p className="tabular-nums mt-1.5 text-lg font-bold tracking-tight text-emerald-700 md:text-xl">
                  {loading || !report
                    ? "—"
                    : formatMoney(report.estimated_profit)}
                </p>
              </div>
            </div>

            {/* Recent Sales List */}
            <section className="space-y-2">
              <div className="flex items-center justify-between px-0.5">
                <h2 className="text-xs font-bold uppercase tracking-wide text-slate-500 leading-relaxed">
                  {t("reports.recentSales")}
                </h2>
                {report && Number(report.credit_collected) > 0 ? (
                  <span className="tabular-nums text-[11px] font-semibold text-emerald-700 leading-relaxed">
                    {t("reports.creditPaid", {
                      amount: formatMoney(report.credit_collected),
                    })}
                  </span>
                ) : null}
              </div>

              {loading ? (
                <div className="space-y-2">
                  {Array.from({ length: 3 }).map((_, idx) => (
                    <div
                      key={idx}
                      className="h-[74px] animate-pulse rounded-2xl border border-slate-200 bg-white p-3.5"
                    />
                  ))}
                </div>
              ) : sales.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-white px-4 py-10 text-center">
                  <p className="text-sm font-semibold text-slate-800 leading-relaxed">
                    {t("reports.emptySales")}
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
                  {sales.map((sale) => {
                    const isCredit = sale.sale_type === "CREDIT";
                    const summary = sale.items
                      .map((i) => `${i.quantity}× ${i.product_name}`)
                      .join(", ");

                    return (
                      <div
                        key={sale.id}
                        className="flex items-start justify-between gap-3 px-3.5 py-3 md:items-center md:px-5 md:py-3.5"
                      >
                        <div className="min-w-0 flex-1 md:flex md:items-center md:gap-4">
                          <div className="flex flex-wrap items-center gap-1.5 md:w-44 md:shrink-0">
                            <span
                              className={[
                                "inline-flex rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide leading-relaxed",
                                !isCredit
                                  ? "bg-emerald-100 text-emerald-800"
                                  : sale.is_paid
                                    ? "bg-slate-100 text-slate-700"
                                    : "bg-amber-100 text-amber-800",
                              ].join(" ")}
                            >
                              {!isCredit
                                ? t("reports.badgeCash")
                                : sale.is_paid
                                  ? t("reports.badgeCreditPaid")
                                  : t("reports.badgeCreditUnpaid")}
                            </span>
                            {sale.customer_name ? (
                              <span className="truncate text-xs font-semibold text-slate-800 leading-relaxed">
                                {sale.customer_name}
                              </span>
                            ) : null}
                          </div>

                          <p className="mt-1 truncate text-xs text-slate-600 md:mt-0 md:flex-1 leading-relaxed">
                            {summary}
                          </p>

                          <p className="mt-0.5 text-[11px] text-slate-400 md:mt-0 md:w-36 md:shrink-0 md:text-right">
                            {period === "daily"
                              ? formatTime(sale.created_at)
                              : `${formatShortDate(sale.created_at)} · ${formatTime(sale.created_at)}`}
                          </p>
                        </div>

                        <span className="tabular-nums shrink-0 text-sm font-bold text-slate-900 md:w-28 md:text-right">
                          {formatMoney(sale.total_amount)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </AppShell>
  );
}
