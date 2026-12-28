import { LogOut } from "lucide-react";
import type { ReactNode } from "react";

import { useAuth } from "../../context/AuthContext";
import { useLanguage } from "../../context/LanguageContext";
import { BottomNav, LanguageSwitchButton, SidebarNav } from "./BottomNav";

interface AppShellProps {
  title: string;
  subtitle?: string;
  headerRight?: ReactNode;
  bottomOffsetClass?: string;
  /** When true, main content spans full available width (used by split-screen POS workstation). */
  fullWidth?: boolean;
  children: ReactNode;
}

export function AppShell({
  title,
  subtitle,
  headerRight,
  bottomOffsetClass = "pb-20 md:pb-6",
  fullWidth = false,
  children,
}: AppShellProps) {
  const { logout } = useAuth();
  const { t } = useLanguage();

  return (
    <div className="min-h-dvh w-full bg-[#f8fafc] md:flex">
      <SidebarNav />

      <div className="mx-auto flex min-h-dvh w-full max-w-lg flex-1 flex-col bg-[#f8fafc] md:mx-0 md:max-w-none md:min-w-0">
        <header className="sticky top-0 z-30 flex min-h-[56px] items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-2 md:px-6">
          <div className="min-w-0">
            <h1 className="truncate text-[17px] font-bold tracking-tight text-slate-900 leading-relaxed">
              {title}
            </h1>
            {subtitle ? (
              <p className="truncate text-xs font-medium text-slate-500 leading-relaxed">
                {subtitle}
              </p>
            ) : null}
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {headerRight}
            <div className="md:hidden">
              <LanguageSwitchButton compact />
            </div>
            <button
              type="button"
              onClick={logout}
              title={t("nav.signOut")}
              aria-label={t("nav.signOut")}
              className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 md:hidden"
            >
              <LogOut className="h-[18px] w-[18px]" />
            </button>
          </div>
        </header>

        <main className={`flex-1 ${bottomOffsetClass}`}>
          {fullWidth ? (
            children
          ) : (
            <div className="mx-auto w-full md:max-w-5xl md:px-2">{children}</div>
          )}
        </main>

        <BottomNav />
      </div>
    </div>
  );
}
