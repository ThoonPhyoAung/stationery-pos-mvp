import {
  AlertCircle,
  Camera,
  CameraOff,
  Image as ImageIcon,
  Info,
  Link2,
  Loader2,
  Plus,
  ScanLine,
  Trash2,
  Video,
  X,
} from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";

import { ApiError, inventoryApi } from "../../api/client";
import { useLanguage } from "../../context/LanguageContext";
import type { Category, Product, ProductInput } from "../../types/api";
import {
  CloudinaryUploadError,
  isCloudinaryConfigured,
  uploadProductImage,
} from "../../utils/cloudinary";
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
  const { t } = useLanguage();
  const isEditing = Boolean(product);
  const cloudinaryReady = isCloudinaryConfigured();

  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const localPreviewRef = useRef<string | null>(null);

  const [name, setName] = useState("");
  const [categoryId, setCategoryId] = useState<string>("");
  const [sellingPrice, setSellingPrice] = useState("");
  const [costPrice, setCostPrice] = useState("");
  const [stockQty, setStockQty] = useState("0");
  const [lowStockThreshold, setLowStockThreshold] = useState("5");
  const [barcode, setBarcode] = useState("");
  const [imageUrl, setImageUrl] = useState("");

  const [localPreviewUrl, setLocalPreviewUrl] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoNotice, setPhotoNotice] = useState<string | null>(null);
  const [showUrlInput, setShowUrlInput] = useState(!cloudinaryReady);

  const [showNewCategory, setShowNewCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [creatingCategory, setCreatingCategory] = useState(false);

  const [scannerOpen, setScannerOpen] = useState(false);
  const [liveCameraOpen, setLiveCameraOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const clearLocalPreview = () => {
    if (localPreviewRef.current) {
      URL.revokeObjectURL(localPreviewRef.current);
      localPreviewRef.current = null;
    }
    setLocalPreviewUrl(null);
  };

  useEffect(() => {
    return () => {
      if (localPreviewRef.current) {
        URL.revokeObjectURL(localPreviewRef.current);
        localPreviewRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!open) return;

    setError(null);
    setPhotoNotice(null);
    setUploadingPhoto(false);
    setShowNewCategory(false);
    setNewCategoryName("");
    setConfirmDeleteOpen(false);
    setScannerOpen(false);
    setLiveCameraOpen(false);
    setShowUrlInput(!cloudinaryReady);
    clearLocalPreview();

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
  }, [open, product, categories, cloudinaryReady]);

  if (!open) return null;

  const previewSrc = localPreviewUrl || imageUrl.trim() || null;

  const processSelectedPhotoFile = async (file: File) => {
    setError(null);
    setPhotoNotice(null);

    clearLocalPreview();
    const objectUrl = URL.createObjectURL(file);
    localPreviewRef.current = objectUrl;
    setLocalPreviewUrl(objectUrl);

    if (!cloudinaryReady) {
      setShowUrlInput(true);
      setPhotoNotice(t("productForm.cloudinaryHint"));
      return;
    }

    setUploadingPhoto(true);
    try {
      const secureUrl = await uploadProductImage(file);
      setImageUrl(secureUrl);
      clearLocalPreview();
    } catch (err) {
      setShowUrlInput(true);
      setPhotoNotice(
        err instanceof CloudinaryUploadError
          ? err.message
          : t("productForm.uploadError"),
      );
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handlePhotoSelected = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Reset input value so picking the same file again still triggers onChange
    event.target.value = "";
    if (!file) return;

    await processSelectedPhotoFile(file);
  };

  const handleRemovePhoto = () => {
    clearLocalPreview();
    setImageUrl("");
    setPhotoNotice(null);
  };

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
          : t("productForm.errCategoryCreate"),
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
      setError(t("productForm.errName"));
      return;
    }

    const parsedCategory = Number(categoryId);
    if (!parsedCategory) {
      setError(t("productForm.errCategory"));
      return;
    }

    if (!isValidDecimalInput(sellingPrice)) {
      setError(t("productForm.errSellingPrice"));
      return;
    }

    if (costPrice.trim() && !isValidDecimalInput(costPrice)) {
      setError(t("productForm.errCostPrice"));
      return;
    }

    const parsedStock = Number(stockQty.trim());
    if (!Number.isInteger(parsedStock) || parsedStock < 0) {
      setError(t("productForm.errStock"));
      return;
    }

    const parsedThreshold = Number(lowStockThreshold.trim());
    if (!Number.isInteger(parsedThreshold) || parsedThreshold < 0) {
      setError(t("productForm.errThreshold"));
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
        err instanceof ApiError ? err.message : t("productForm.errSave"),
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
        err instanceof ApiError ? err.message : t("productForm.errArchive"),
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
              className="text-base font-bold text-slate-900 leading-relaxed"
            >
              {isEditing
                ? t("productForm.editTitle")
                : t("productForm.addTitle")}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label={t("common.close")}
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
              {/* Product Photo Picker + Preview */}
              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-600 leading-relaxed">
                    {t("productForm.photoLabel")}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowUrlInput((prev) => !prev)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-900 leading-relaxed"
                  >
                    <Link2 className="h-3.5 w-3.5" />
                    {showUrlInput
                      ? t("productForm.hideUrlToggle")
                      : t("productForm.pasteUrlToggle")}
                  </button>
                </div>

                {/* Hidden file inputs: camera (rear) and gallery */}
                <input
                  ref={cameraInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={(e) => void handlePhotoSelected(e)}
                  className="hidden"
                />
                <input
                  ref={galleryInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => void handlePhotoSelected(e)}
                  className="hidden"
                />

                {previewSrc ? (
                  <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
                    <img
                      src={previewSrc}
                      alt={name || t("productForm.photoLabel")}
                      className="h-40 w-full object-cover"
                    />
                    {uploadingPhoto ? (
                      <div className="absolute inset-0 flex items-center justify-center gap-2 bg-slate-900/55 text-xs font-semibold text-white">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>{t("productForm.uploadingPhoto")}</span>
                      </div>
                    ) : null}
                    <button
                      type="button"
                      disabled={uploadingPhoto}
                      onClick={handleRemovePhoto}
                      aria-label={t("productForm.removePhoto")}
                      className="absolute right-2 top-2 flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900/70 text-white transition-colors hover:bg-slate-900 disabled:opacity-50"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ) : null}

                <div
                  className={[
                    "grid grid-cols-3 gap-2",
                    previewSrc ? "mt-2" : "",
                  ].join(" ")}
                >
                  <button
                    type="button"
                    disabled={uploadingPhoto}
                    onClick={() => setLiveCameraOpen(true)}
                    className="flex min-h-[44px] flex-col items-center justify-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50/70 px-2 py-2 text-center text-xs font-semibold text-emerald-800 transition-colors hover:border-emerald-600 hover:bg-emerald-50 disabled:opacity-50 sm:flex-row sm:gap-1.5 leading-snug"
                  >
                    <Video className="h-4 w-4 shrink-0" />
                    <span>{t("productForm.liveCamera")}</span>
                  </button>
                  <button
                    type="button"
                    disabled={uploadingPhoto}
                    onClick={() => cameraInputRef.current?.click()}
                    className="flex min-h-[44px] flex-col items-center justify-center gap-1 rounded-xl border border-slate-300 bg-white px-2 py-2 text-center text-xs font-semibold text-slate-700 transition-colors hover:border-emerald-600 hover:text-emerald-700 disabled:opacity-50 sm:flex-row sm:gap-1.5 leading-snug"
                  >
                    <Camera className="h-4 w-4 shrink-0" />
                    <span>{t("productForm.takePhoto")}</span>
                  </button>
                  <button
                    type="button"
                    disabled={uploadingPhoto}
                    onClick={() => galleryInputRef.current?.click()}
                    className="flex min-h-[44px] flex-col items-center justify-center gap-1 rounded-xl border border-slate-300 bg-white px-2 py-2 text-center text-xs font-semibold text-slate-700 transition-colors hover:border-emerald-600 hover:text-emerald-700 disabled:opacity-50 sm:flex-row sm:gap-1.5 leading-snug"
                  >
                    <ImageIcon className="h-4 w-4 shrink-0" />
                    <span>{t("productForm.chooseGallery")}</span>
                  </button>
                </div>

                {photoNotice ? (
                  <div className="mt-2 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 leading-relaxed">
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                    <span>{photoNotice}</span>
                  </div>
                ) : null}

                {showUrlInput ? (
                  <div className="mt-2">
                    <input
                      id="prod-image-url"
                      type="url"
                      value={imageUrl}
                      onChange={(e) => {
                        clearLocalPreview();
                        setImageUrl(e.target.value);
                      }}
                      placeholder={t("productForm.imageUrlPlaceholder")}
                      className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                    />
                  </div>
                ) : null}
              </div>

              <div>
                <label
                  htmlFor="prod-name"
                  className="mb-1 block text-xs font-semibold text-slate-600 leading-relaxed"
                >
                  {t("productForm.name")}{" "}
                  <span className="text-red-600">*</span>
                </label>
                <input
                  id="prod-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t("productForm.namePlaceholder")}
                  className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                />
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label
                    htmlFor="prod-category"
                    className="text-xs font-semibold text-slate-600 leading-relaxed"
                  >
                    {t("productForm.category")}{" "}
                    <span className="text-red-600">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowNewCategory((prev) => !prev)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-800 leading-relaxed"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {showNewCategory
                      ? t("common.cancel")
                      : t("productForm.newCategory")}
                  </button>
                </div>

                {showNewCategory ? (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newCategoryName}
                      onChange={(e) => setNewCategoryName(e.target.value)}
                      placeholder={t("productForm.categoryPlaceholder")}
                      className="min-h-[44px] flex-1 rounded-xl border border-slate-300 px-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                    />
                    <button
                      type="button"
                      disabled={creatingCategory || !newCategoryName.trim()}
                      onClick={() => void handleCreateCategory()}
                      className="min-h-[44px] shrink-0 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-700 disabled:bg-slate-300"
                    >
                      {creatingCategory ? "..." : t("common.add")}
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
                    <option value="">{t("productForm.selectCategory")}</option>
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
                    className="mb-1 block text-xs font-semibold text-slate-600 leading-relaxed"
                  >
                    {t("productForm.sellingPrice")}{" "}
                    <span className="text-red-600">*</span>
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
                    className="mb-1 block text-xs font-semibold text-slate-600 leading-relaxed"
                  >
                    {t("productForm.costPrice")}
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
                    className="mb-1 block text-xs font-semibold text-slate-600 leading-relaxed"
                  >
                    {t("productForm.stockQty")}{" "}
                    <span className="text-red-600">*</span>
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
                    className="mb-1 block text-xs font-semibold text-slate-600 leading-relaxed"
                  >
                    {t("productForm.lowStockAt")}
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
                  className="mb-1 block text-xs font-semibold text-slate-600 leading-relaxed"
                >
                  {t("productForm.barcode")}
                </label>
                <div className="flex gap-2">
                  <input
                    id="prod-barcode"
                    type="text"
                    value={barcode}
                    onChange={(e) => setBarcode(e.target.value)}
                    placeholder={t("productForm.barcodePlaceholder")}
                    className="tabular-nums min-h-[44px] flex-1 rounded-xl border border-slate-300 px-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  />
                  <button
                    type="button"
                    onClick={() => setScannerOpen(true)}
                    aria-label={t("pos.scanBarcode")}
                    className="flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-xl border border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100"
                  >
                    <ScanLine className="h-5 w-5" />
                  </button>
                </div>
              </div>

              {error ? (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm font-medium text-red-700 leading-relaxed"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              ) : null}

              {isEditing ? (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteOpen(true)}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 text-sm font-semibold text-red-700 transition-colors hover:bg-red-100 leading-relaxed"
                >
                  <Trash2 className="h-4 w-4" />
                  {t("productForm.archiveButton")}
                </button>
              ) : null}
            </div>

            <div className="border-t border-slate-200 bg-white px-4 py-3">
              <button
                type="submit"
                disabled={submitting || uploadingPhoto}
                className="min-h-[48px] w-full rounded-2xl bg-emerald-600 text-[15px] font-bold text-white transition-colors hover:bg-emerald-700 disabled:bg-slate-300 leading-relaxed"
              >
                {uploadingPhoto
                  ? t("productForm.uploadingPhoto")
                  : submitting
                    ? t("common.saving")
                    : isEditing
                      ? t("productForm.saveChanges")
                      : t("productForm.createProduct")}
              </button>
            </div>
          </form>
        </div>
      </div>

      <LiveCameraCaptureModal
        open={liveCameraOpen}
        onCaptured={(file) => {
          setLiveCameraOpen(false);
          void processSelectedPhotoFile(file);
        }}
        onClose={() => setLiveCameraOpen(false)}
      />

      <BarcodeScannerModal
        open={scannerOpen}
        onDetected={(code) => setBarcode(code)}
        onClose={() => setScannerOpen(false)}
      />

      <ConfirmDialog
        open={confirmDeleteOpen}
        title={t("productForm.archiveConfirmTitle")}
        description={t("productForm.archiveConfirmDesc", {
          name: product?.name ?? "",
        })}
        confirmLabel={t("productForm.archiveConfirmAction")}
        tone="danger"
        loading={deleting}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </>
  );
}

interface LiveCameraCaptureModalProps {
  open: boolean;
  onCaptured: (file: File) => void;
  onClose: () => void;
}

function LiveCameraCaptureModal({
  open,
  onCaptured,
  onClose,
}: LiveCameraCaptureModalProps) {
  const { t } = useLanguage();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const tRef = useRef(t);

  useEffect(() => {
    tRef.current = t;
  }, [t]);

  const [starting, setStarting] = useState(false);
  const [ready, setReady] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const stopStream = () => {
    const stream = streamRef.current;
    streamRef.current = null;
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  };

  useEffect(() => {
    if (!open) return;

    let cancelled = false;
    setCameraError(null);
    setReady(false);
    setCapturing(false);

    const canUseCamera =
      typeof navigator !== "undefined" &&
      Boolean(navigator.mediaDevices?.getUserMedia);

    if (!canUseCamera) {
      setCameraError(tRef.current("productForm.cameraErrUnavailable"));
      return;
    }

    const startCamera = async () => {
      setStarting(true);
      try {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: "environment",
              width: { ideal: 1280 },
              height: { ideal: 720 },
            },
            audio: false,
          });
        } catch (constraintErr) {
          const errName =
            constraintErr instanceof DOMException ? constraintErr.name : "";
          if (errName === "OverconstrainedError") {
            stream = await navigator.mediaDevices.getUserMedia({
              video: true,
              audio: false,
            });
          } else {
            throw constraintErr;
          }
        }

        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        streamRef.current = stream;
        const video = videoRef.current;
        if (video) {
          video.srcObject = stream;
          await video.play().catch(() => {});
          if (!cancelled) {
            setReady(true);
          }
        }
      } catch (err) {
        if (!cancelled) {
          const message =
            err instanceof Error && err.message ? err.message : "";
          const name = err instanceof Error && err.name ? err.name : "";
          if (/permission|denied|NotAllowed/i.test(`${name} ${message}`)) {
            setCameraError(tRef.current("productForm.cameraErrDenied"));
          } else if (/NotFound|no camera|device/i.test(`${name} ${message}`)) {
            setCameraError(tRef.current("productForm.cameraErrNotFound"));
          } else {
            setCameraError(tRef.current("productForm.cameraErrGeneric"));
          }
        }
      } finally {
        if (!cancelled) {
          setStarting(false);
        }
      }
    };

    void startCamera();

    return () => {
      cancelled = true;
      stopStream();
    };
  }, [open]);

  if (!open) return null;

  const handleSnapPhoto = () => {
    const video = videoRef.current;
    if (!video || !ready || capturing) return;

    const width = video.videoWidth || 1280;
    const height = video.videoHeight || 720;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      setCameraError(t("productForm.cameraCaptureError"));
      return;
    }

    setCapturing(true);
    ctx.drawImage(video, 0, 0, width, height);

    canvas.toBlob(
      (blob) => {
        if (!blob) {
          setCapturing(false);
          setCameraError(t("productForm.cameraCaptureError"));
          return;
        }
        const file = new File([blob], `product-photo-${Date.now()}.jpg`, {
          type: "image/jpeg",
        });
        stopStream();
        setCapturing(false);
        onCaptured(file);
      },
      "image/jpeg",
      0.9,
    );
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-slate-900/60 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="live-camera-modal-title"
    >
      <div className="pb-safe w-full max-w-md rounded-t-2xl border border-slate-200 bg-white p-4 shadow-xl sm:rounded-2xl">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <Camera className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h2
                id="live-camera-modal-title"
                className="text-base font-bold text-slate-900 leading-relaxed"
              >
                {t("productForm.liveCameraTitle")}
              </h2>
              <p className="text-xs text-slate-500 leading-relaxed">
                {t("productForm.liveCameraSubtitle")}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              stopStream();
              onClose();
            }}
            aria-label={t("common.close")}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-950">
          {cameraError ? (
            <div className="flex min-h-[220px] flex-col items-center justify-center gap-2 bg-slate-50 px-5 py-6 text-center">
              <CameraOff className="h-8 w-8 text-amber-600" />
              <p className="text-sm font-medium leading-relaxed text-slate-700">
                {cameraError}
              </p>
            </div>
          ) : (
            <>
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                onLoadedMetadata={() => setReady(true)}
                className="aspect-[4/3] w-full bg-slate-950 object-cover"
              />
              {starting ? (
                <div className="absolute inset-0 flex items-center justify-center bg-slate-950/70 text-sm font-medium text-white">
                  {t("scanner.starting")}
                </div>
              ) : null}
            </>
          )}
        </div>

        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={() => {
              stopStream();
              onClose();
            }}
            className="min-h-[44px] flex-1 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
          >
            {t("common.cancel")}
          </button>
          <button
            type="button"
            disabled={Boolean(cameraError) || starting || !ready || capturing}
            onClick={handleSnapPhoto}
            className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:bg-slate-300"
          >
            {capturing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>{t("productForm.capturingPhoto")}</span>
              </>
            ) : (
              <>
                <Camera className="h-4 w-4" />
                <span>{t("productForm.snapPhoto")}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
