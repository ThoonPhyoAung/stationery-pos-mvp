import { ChevronUp, ShoppingCart } from "lucide-react";

import { formatCents } from "../../utils/format";

interface CartBarProps {
  itemCount: number;
  totalCents: number;
  onOpenCheckout: () => void;
}

export function CartBar({
  itemCount,
  totalCents,
  onOpenCheckout,
}: CartBarProps) {
  if (itemCount === 0) return null;

  return (
    <div className="fixed inset-x-0 bottom-[58px] z-30 mx-auto w-full max-w-md px-3 pb-2.5">
      <button
        type="button"
        onClick={onOpenCheckout}
        className="flex min-h-[54px] w-full items-center justify-between gap-3 rounded-2xl bg-emerald-600 px-4 py-2.5 text-white shadow-lg shadow-emerald-900/15 transition-colors hover:bg-emerald-700 active:scale-[0.99]"
      >
        <div className="flex items-center gap-2.5">
          <span className="tabular-nums flex h-8 min-w-8 items-center justify-center rounded-xl bg-white/20 px-2 text-sm font-bold">
            {itemCount}
          </span>
          <div className="text-left">
            <p className="text-[11px] font-medium text-emerald-100">
              {itemCount === 1 ? "1 item" : `${itemCount} items`}
            </p>
            <p className="tabular-nums text-[16px] font-bold leading-tight">
              {formatCents(totalCents)}
            </p>
          </div>
        </div>

        <span className="flex items-center gap-1.5 text-sm font-bold">
          <ShoppingCart className="h-4 w-4" />
          Checkout
          <ChevronUp className="h-4 w-4" />
        </span>
      </button>
    </div>
  );
}
