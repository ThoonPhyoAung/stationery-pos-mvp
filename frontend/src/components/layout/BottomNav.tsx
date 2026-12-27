import { BarChart3, BookUser, Boxes, ShoppingBag } from "lucide-react";
import { NavLink } from "react-router-dom";

const NAV_ITEMS = [
  { to: "/", label: "Sell", icon: ShoppingBag, end: true },
  { to: "/inventory", label: "Inventory", icon: Boxes, end: false },
  { to: "/credits", label: "Credits", icon: BookUser, end: false },
  { to: "/reports", label: "Reports", icon: BarChart3, end: false },
] as const;

export function BottomNav() {
  return (
    <nav
      aria-label="Primary navigation"
      className="pb-safe fixed inset-x-0 bottom-0 z-40 mx-auto w-full max-w-md border-t border-slate-200 bg-white"
    >
      <div className="grid grid-cols-4">
        {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              [
                "flex min-h-[58px] flex-col items-center justify-center gap-1 px-1 py-2 text-[11px] font-semibold tracking-tight transition-colors",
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
                  <Icon className="h-[19px] w-[19px]" strokeWidth={isActive ? 2.4 : 2} />
                </span>
                <span>{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
