import { LogOut } from "lucide-react";
import type { ReactNode } from "react";

import { useAuth } from "../../context/AuthContext";
import { BottomNav } from "./BottomNav";

interface AppShellProps {
  title: string;
  subtitle?: string;
  headerRight?: ReactNode;
  bottomOffsetClass?: string;
  children: ReactNode;
}

export function AppShell({
  title,
  subtitle,
  headerRight,
  bottomOffsetClass = "pb-20",
  children,
}: AppShellProps) {
  const { logout } = useAuth();

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col bg-[#f8fafc] shadow-sm">
      <header className="sticky top-0 z-30 flex min-h-[56px] items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-2">
        <div className="min-w-0">
          <h1 className="truncate text-[17px] font-bold tracking-tight text-slate-900">
            {title}
          </h1>
          {subtitle ? (
            <p className="truncate text-xs font-medium text-slate-500">{subtitle}</p>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {headerRight}
          <button
            type="button"
            onClick={logout}
            title="Sign out"
            aria-label="Sign out"
            className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <LogOut className="h-[18px] w-[18px]" />
          </button>
        </div>
      </header>

      <main className={`flex-1 ${bottomOffsetClass}`}>{children}</main>

      <BottomNav />
    </div>
  );
}
