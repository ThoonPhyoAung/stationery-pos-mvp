import { Package } from "lucide-react";

import { useLanguage } from "../../context/LanguageContext";
import type { Product } from "../../types/api";
import { formatMoney } from "../../utils/format";

interface ProductGridCardProps {
  product: Product;
  cartQty: number;
  onAdd: (product: Product) => void;
}

export function ProductGridCard({
  product,
  cartQty,
  onAdd,
}: ProductGridCardProps) {
  const { t } = useLanguage();
  const isOutOfStock = product.stock_quantity === 0;
  const isLowStock =
    !isOutOfStock && product.stock_quantity <= product.low_stock_threshold;
  const atMaxInCart = cartQty >= product.stock_quantity;
  const disabled = isOutOfStock;

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => onAdd(product)}
      className={[
        "group relative flex min-h-[128px] w-full flex-col justify-between rounded-2xl border bg-white p-3 text-left transition-colors active:scale-[0.985]",
        disabled
          ? "border-slate-200 bg-slate-50 opacity-65"
          : cartQty > 0
            ? "border-emerald-600 ring-1 ring-emerald-600"
            : "border-slate-200 hover:border-slate-300",
      ].join(" ")}
      aria-label={`${product.name}, ${formatMoney(product.selling_price)}, ${product.stock_quantity}`}
    >
      {cartQty > 0 ? (
        <span className="tabular-nums absolute right-2 top-2 z-10 flex h-6 min-w-6 items-center justify-center rounded-full bg-emerald-600 px-1.5 text-xs font-bold text-white shadow-sm">
          {cartQty}
        </span>
      ) : null}

      <div>
        {product.image_url ? (
          <div className="mb-2 h-20 w-full overflow-hidden rounded-xl border border-slate-100 bg-slate-50">
            <img
              src={product.image_url}
              alt={product.name}
              loading="lazy"
              className="h-full w-full object-cover"
            />
          </div>
        ) : (
          <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
            <Package className="h-4 w-4" />
          </div>
        )}

        <p className="line-clamp-2 text-[13.5px] font-semibold leading-relaxed text-slate-900">
          {product.name}
        </p>
      </div>

      <div className="mt-2.5 flex items-end justify-between gap-1.5">
        <span className="tabular-nums text-[15px] font-bold tracking-tight text-slate-900">
          {formatMoney(product.selling_price)}
        </span>

        <span
          className={[
            "tabular-nums inline-flex shrink-0 items-center rounded-md px-1.5 py-0.5 text-[11px] font-semibold leading-relaxed",
            isOutOfStock
              ? "bg-slate-200 text-slate-600"
              : isLowStock
                ? "bg-amber-100 text-amber-800"
                : "bg-slate-100 text-slate-600",
          ].join(" ")}
        >
          {isOutOfStock
            ? t("product.out")
            : atMaxInCart
              ? t("product.max", { count: product.stock_quantity })
              : t("product.left", { count: product.stock_quantity })}
        </span>
      </div>
    </button>
  );
}
