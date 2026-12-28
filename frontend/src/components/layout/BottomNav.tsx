import {
  BarChart3,
  BookUser,
  Boxes,
  LogOut,
  ShoppingBag,
  Store,
} from "lucide-react";
import { NavLink } from "react-router-dom";

import { useAuth } from "../../context/AuthContext";
import { useLanguage } from "../../context/LanguageContext";
import type { TranslationKey } from "../../i18n/translations";

const NAV_ITEMS: ReadonlyArray<{
  to: string;
  labelKey: TranslationKey;
  icon: typeof ShoppingBag;
  end: boolean;
}> = [
  { to: "/", labelKey: "nav.sell", icon: ShoppingBag, end: true },
  { to: "/inventory", labelKey: "nav.inventory", icon: Boxes, end: false },
  { to: "/credits", labelKey: "nav.credits", icon: BookUser, end: false },
  { to: "/reports", labelKey: "nav.reports", icon: BarChart3, end: false },
];

export function LanguageSwitchButton({ compact = false }: { compact?: boolean }) {
  const { language, toggleLanguage, t } = useLanguage();

  return (
    <button
      type="button"
      onClick={toggleLanguage}
      aria-label={t("lang.switchLabel")}
      title={t("lang.switchLabel")}
      className={[
        "inline-flex min-h-[40px] items-center rounded-xl border border-slate-200 bg-slate-50 p-0.5 text-xs font-semibold transition-colors hover:border-slate-300",
        compact ? "" : "w-full justify-between",
      ].join(" ")}
    >
      <span
        className={[
          "flex min-h-[34px] items-center justify-center rounded-lg px-2.5 leading-relaxed transition-colors",
          !compact ? "flex-1" : "",
          language === "en"
            ? "bg-white text-slate-900 shadow-xs"
            : "text-slate-500",
        ].join(" ")}
      >
        EN
      </span>
      <span
        className={[
          "flex min-h-[34px] items-center justify-center rounded-lg px-2.5 leading-relaxed transition-colors",
          !compact ? "flex-1" : "",
          language === "my"
            ? "bg-white text-slate-900 shadow-xs"
            : "text-slate-500",
        ].join(" ")}
      >
        မြန်မာ
      </span>
    </button>
  );
}

export function SidebarNav() {
  const { logout } = useAuth();
  const { t } = useLanguage();

  return (
    <aside
      aria-label={t("nav.primaryLabel")}
      className="hidden md:sticky md:top-0 md:flex md:h-dvh md:w-56 md:shrink-0 md:flex-col md:border-r md:border-slate-200 md:bg-white"
    >
      <div className="flex min-h-[56px] items-center gap-2.5 border-b border-slate-200 px-4 py-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
          <Store className="h-[18px] w-[18px]" />
        </span>
        <span className="truncate text-[15px] font-bold tracking-tight text-slate-900 leading-relaxed">
          {t("app.name")}
        </span>
      </div>

      <nav className="flex-1 space-y-1 p-3">
        {NAV_ITEMS.map(({ to, labelKey, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              [
                "flex min-h-[46px] items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold transition-colors leading-relaxed",
                isActive
                  ? "bg-emerald-50 text-emerald-800"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
              ].join(" ")
            }
          >
            {({ isActive }) => (
              <>
                <Icon
                  className={[
                    "h-[19px] w-[19px] shrink-0",
                    isActive ? "text-emerald-700" : "text-slate-500",
                  ].join(" ")}
                  strokeWidth={isActive ? 2.3 : 2}
                />
                <span className="truncate">{t(labelKey)}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="space-y-2 border-t border-slate-200 p-3">
        <LanguageSwitchButton />
        <button
          type="button"
          onClick={logout}
          className="flex min-h-[44px] w-full items-center gap-2.5 rounded-xl px-3 text-sm font-semibold text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 leading-relaxed"
        >
          <LogOut className="h-[18px] w-[18px] shrink-0 text-slate-500" />
          <span className="truncate">{t("nav.signOut")}</span>
        </button>
      </div>
    </aside>
  );
}

export function BottomNav() {
  const { t } = useLanguage();

  return (
    <nav
      aria-label={t("nav.primaryLabel")}
      className="pb-safe fixed inset-x-0 bottom-0 z-40 mx-auto w-full max-w-lg border-t border-slate-200 bg-white md:hidden"
    >
      <div className="grid grid-cols-4">
        {NAV_ITEMS.map(({ to, labelKey, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              [
                "flex min-h-[58px] flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[11px] font-semibold tracking-tight transition-colors leading-relaxed",
                isActive
                  ? "text-emerald-700"
                  : "text-slate-500 hover:text-slate-900",
              ].join(" ")
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className={[
                    "flex h-7 w-12 items-center justify-center rounded-full transition-colors",
                    isActive ? "bg-emerald-50 text-emerald-700" : "bg-transparent",
                  ].join(" ")}
                >
                  <Icon
                    className="h-[19px] w-[19px]"
                    strokeWidth={isActive ? 2.4 : 2}
                  />
                </span>
                <span className="max-w-full truncate">{t(labelKey)}</span>
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
