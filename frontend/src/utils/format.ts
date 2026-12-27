const moneyFormatter = new Intl.NumberFormat(undefined, {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Parse a decimal string/number into integer minor units (cents) to avoid float drift. */
export function toCents(value: string | number | null | undefined): number {
  if (value === null || value === undefined || value === "") return 0;
  const raw = String(value).trim();
  if (!raw) return 0;

  const negative = raw.startsWith("-");
  const unsigned = negative ? raw.slice(1) : raw;
  if (!/^\d+(\.\d+)?$/.test(unsigned)) return 0;

  const [whole, frac = ""] = unsigned.split(".");
  const paddedFrac = (frac + "00").slice(0, 2);
  const cents = Number(whole) * 100 + Number(paddedFrac);
  return negative ? -cents : cents;
}

export function fromCents(cents: number): string {
  const negative = cents < 0;
  const abs = Math.abs(Math.round(cents));
  const whole = Math.floor(abs / 100);
  const frac = String(abs % 100).padStart(2, "0");
  return `${negative ? "-" : ""}${whole}.${frac}`;
}

export function formatMoney(value: string | number | null | undefined): string {
  const cents = typeof value === "number" && Number.isInteger(value) ? value : toCents(value);
  return moneyFormatter.format(cents / 100);
}

export function formatCents(cents: number): string {
  return moneyFormatter.format(Math.round(cents) / 100);
}

export function isValidDecimalInput(value: string): boolean {
  const trimmed = value.trim();
  return trimmed !== "" && /^\d+(\.\d{1,2})?$/.test(trimmed);
}

export function normalizeDecimal(value: string): string {
  return fromCents(toCents(value));
}

export function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getCurrentMonthString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

export function getCurrentYearString(): string {
  return String(new Date().getFullYear());
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Generate sensible quick-cash tender amounts for a given total (in cents). */
export function getQuickCashPresets(totalCents: number): number[] {
  if (totalCents <= 0) return [];
  const stepOptions = [100, 500, 1000, 5000, 10000, 50000, 100000, 500000, 1000000];
  const candidates = new Set<number>([totalCents]);

  for (const step of stepOptions) {
    if (step >= totalCents / 10) {
      const rounded = Math.ceil(totalCents / step) * step;
      if (rounded > totalCents) {
        candidates.add(rounded);
      }
      if (candidates.size >= 4) break;
    }
  }

  return Array.from(candidates)
    .sort((a, b) => a - b)
    .slice(0, 4);
}
