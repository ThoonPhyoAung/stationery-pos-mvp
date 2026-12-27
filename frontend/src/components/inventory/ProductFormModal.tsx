import { AlertCircle, Plus, ScanLine, Trash2, X } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";

import { ApiError, inventoryApi } from "../../api/client";
import type { Category, Product, ProductInput } from "../../types/api";
import { isValidDecimalInput, normalizeDecimal } from "../../utils/format";
import { BarcodeScannerModal } from "../common/BarcodeScannerModal";
import { ConfirmDialog } from "../common/ConfirmDialog";

interface ProductFormModalProps {
  open: boolean;
  product: Product | null;
  categories: Category[];
  onClose: () => void;
  onSaved: (product: Product, isNew: boolean) => void;
  onDeleted: (productId: number) => void;
  onCategoryCreated: (category: Category) => void;
}

export function ProductFormModal({
  open,
  product,
  categories,
  onClose,
  onSaved,
  onDeleted,
  onCategoryCreated,
}: ProductFormModalProps) {
  const isEditing = Boolean(product);

  const [name, setName] = useState("");
  const [categoryId, setCategoryId] = useState<string>("");
  const [sellingPrice, setSellingPrice] = useState("");
  const [costPrice, setCostPrice] = useState("");
  const [stockQty, setStockQty] = useState("0");
  const [lowStockThreshold, setLowStockThreshold] = useState("5");
  const [barcode, setBarcode] = useState("");
  const [imageUrl, setImageUrl] = useState("");

  const [showNewCategory, setShowNewCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [creatingCategory, setCreatingCategory] = useState(false);

  const [scannerOpen, setScannerOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;

    setError(null);
    setShowNewCategory(false);
    setNewCategoryName("");
    setConfirmDeleteOpen(false);
    setScannerOpen(false);

    if (product) {
      setName(product.name);
      setCategoryId(String(product.category));
      setSellingPrice(product.selling_price);
      setCostPrice(product.cost_price ?? "");
      setStockQty(String(product.stock_quantity));
      setLowStockThreshold(String(product.low_stock_threshold));
      setBarcode(product.barcode ?? "");
      setImageUrl(product.image_url ?? "");
    } else {
      setName("");
      setCategoryId(categories[0] ? String(categories[0].id) : "");
      setSellingPrice("");
      setCostPrice("");
      setStockQty("0");
      setLowStockThreshold("5");
      setBarcode("");
      setImageUrl("");
    }
  }, [open, product, categories]);

  if (!open) return null;

  const handleCreateCategory = async () => {
    const trimmed = newCategoryName.trim();
    if (!trimmed) return;
    setError(null);
    setCreatingCategory(true);
    try {
      const created = await inventoryApi.createCategory(trimmed);
      onCategoryCreated(created);
      setCategoryId(String(created.id));
      setNewCategoryName("");
      setShowNewCategory(false);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Could not create category.",
      );
    } finally {
      setCreatingCategory(false);
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setError("Product name is required.");
      return;
    }

    const parsedCategory = Number(categoryId);
    if (!parsedCategory) {
      setError("Select or create a category.");
      return;
    }

    if (!isValidDecimalInput(sellingPrice)) {
      setError("Enter a valid non-negative selling price.");
      return;
    }

    if (costPrice.trim() && !isValidDecimalInput(costPrice)) {
      setError("Enter a valid non-negative cost price.");
      return;
    }

    const parsedStock = Number(stockQty.trim());
    if (!Number.isInteger(parsedStock) || parsedStock < 0) {
      setError("Stock quantity must be a whole number of 0 or more.");
      return;
    }

    const parsedThreshold = Number(lowStockThreshold.trim());
    if (!Number.isInteger(parsedThreshold) || parsedThreshold < 0) {
      setError("Low-stock alert threshold must be 0 or more.");
      return;
    }

    const payload: ProductInput = {
      name: trimmedName,
      category: parsedCategory,
      selling_price: normalizeDecimal(sellingPrice),
      cost_price: costPrice.trim() ? normalizeDecimal(costPrice) : null,
      stock_quantity: parsedStock,
      low_stock_threshold: parsedThreshold,
      barcode: barcode.trim() || null,
      image_url: imageUrl.trim() || null,
    };

    setSubmitting(true);
    try {
      const saved = product
        ? await inventoryApi.updateProduct(product.id, payload)
        : await inventoryApi.createProduct(payload);
      onSaved(saved, !product);
      onClose();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Could not save product. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!product) return;
    setDeleting(true);
    setError(null);
    try {
      await inventoryApi.deleteProduct(product.id);
      setConfirmDeleteOpen(false);
      onDeleted(product.id);
      onClose();
    } catch (err) {
      setConfirmDeleteOpen(false);
      setError(
        err instanceof ApiError
          ? err.message
          : "Could not archive product.",
      );
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 sm:items-center sm:p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="product-form-title"
      >
        <div className="pb-safe flex max-h-[92dvh] w-full max-w-md flex-col rounded-t-3xl border border-slate-200 bg-white shadow-2xl sm:rounded-2xl">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
            <h2
              id="product-form-title"
              className="text-base font-bold text-slate-900"
            >
              {isEditing ? "Edit Product" : "Add Product"}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close product form"
              className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <form
            onSubmit={handleSubmit}
            className="flex min-h-0 flex-1 flex-col"
          >
            <div className="flex-1 space-y-3.5 overflow-y-auto px-4 py-4">
              <div>
                <label
                  htmlFor="prod-name"
                  className="mb-1 block text-xs font-semibold text-slate-600"
                >
                  Product name <span className="text-red-600">*</span>
                </label>
                <input
                  id="prod-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Staedtler HB Pencil"
                  className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                />
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label
                    htmlFor="prod-category"
                    className="text-xs font-semibold text-slate-600"
                  >
                    Category <span className="text-red-600">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowNewCategory((prev) => !prev)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-800"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {showNewCategory ? "Cancel" : "New category"}
                  </button>
                </div>

                {showNewCategory ? (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newCategoryName}
                      onChange={(e) => setNewCategoryName(e.target.value)}
                      placeholder="Category name"
                      className="min-h-[44px] flex-1 rounded-xl border border-slate-300 px-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                    />
                    <button
                      type="button"
                      disabled={creatingCategory || !newCategoryName.trim()}
                      onClick={() => void handleCreateCategory()}
                      className="min-h-[44px] shrink-0 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-700 disabled:bg-slate-300"
                    >
                      {creatingCategory ? "..." : "Add"}
                    </button>
                  </div>
                ) : (
                  <select
                    id="prod-category"
                    required
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  >
                    <option value="">Select a category</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="prod-selling-price"
                    className="mb-1 block text-xs font-semibold text-slate-600"
                  >
                    Selling price <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="prod-selling-price"
                    type="text"
                    inputMode="decimal"
                    required
                    value={sellingPrice}
                    onChange={(e) => setSellingPrice(e.target.value)}
                    placeholder="0.00"
                    className="tabular-nums min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm font-semibold text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  />
                </div>
                <div>
                  <label
                    htmlFor="prod-cost-price"
                    className="mb-1 block text-xs font-semibold text-slate-600"
                  >
                    Cost price (optional)
                  </label>
                  <input
                    id="prod-cost-price"
                    type="text"
                    inputMode="decimal"
                    value={costPrice}
                    onChange={(e) => setCostPrice(e.target.value)}
                    placeholder="0.00"
                    className="tabular-nums min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="prod-stock"
                    className="mb-1 block text-xs font-semibold text-slate-600"
                  >
                    Stock quantity <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="prod-stock"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    step={1}
                    required
                    value={stockQty}
                    onChange={(e) => setStockQty(e.target.value)}
                    className="tabular-nums min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm font-semibold text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  />
                </div>
                <div>
                  <label
                    htmlFor="prod-low-stock"
                    className="mb-1 block text-xs font-semibold text-slate-600"
                  >
                    Low-stock alert at
                  </label>
                  <input
                    id="prod-low-stock"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    step={1}
                    value={lowStockThreshold}
                    onChange={(e) => setLowStockThreshold(e.target.value)}
                    className="tabular-nums min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="prod-barcode"
                  className="mb-1 block text-xs font-semibold text-slate-600"
                >
                  Barcode (optional)
                </label>
                <div className="flex gap-2">
                  <input
                    id="prod-barcode"
                    type="text"
                    value={barcode}
                    onChange={(e) => setBarcode(e.target.value)}
                    placeholder="Scan or type barcode"
                    className="tabular-nums min-h-[44px] flex-1 rounded-xl border border-slate-300 px-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  />
                  <button
                    type="button"
                    onClick={() => setScannerOpen(true)}
                    aria-label="Scan barcode with camera"
                    className="flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-xl border border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100"
                  >
                    <ScanLine className="h-5 w-5" />
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="prod-image-url"
                  className="mb-1 block text-xs font-semibold text-slate-600"
                >
                  Image URL (optional)
                </label>
                <input
                  id="prod-image-url"
                  type="url"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="https://res.cloudinary.com/..."
                  className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                />
              </div>

              {error ? (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm font-medium text-red-700"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              ) : null}

              {isEditing ? (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteOpen(true)}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 text-sm font-semibold text-red-700 transition-colors hover:bg-red-100"
                >
                  <Trash2 className="h-4 w-4" />
                  Archive product
                </button>
              ) : null}
            </div>

            <div className="border-t border-slate-200 bg-white px-4 py-3">
              <button
                type="submit"
                disabled={submitting}
                className="min-h-[48px] w-full rounded-2xl bg-emerald-600 text-[15px] font-bold text-white transition-colors hover:bg-emerald-700 disabled:bg-slate-300"
              >
                {submitting
                  ? "Saving..."
                  : isEditing
                    ? "Save Changes"
                    : "Create Product"}
              </button>
            </div>
          </form>
        </div>
      </div>

      <BarcodeScannerModal
        open={scannerOpen}
        onDetected={(code) => setBarcode(code)}
        onClose={() => setScannerOpen(false)}
      />

      <ConfirmDialog
        open={confirmDeleteOpen}
        title="Archive this product?"
        description={`"${product?.name ?? ""}" will be hidden from the POS screen, while past sales history stays intact.`}
        confirmLabel="Archive"
        tone="danger"
        loading={deleting}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </>
  );
}
