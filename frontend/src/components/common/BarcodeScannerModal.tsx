import { Camera, CameraOff, Keyboard, Loader2, ScanLine, X } from "lucide-react";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import type { Html5Qrcode } from "html5-qrcode";

import { useLanguage } from "../../context/LanguageContext";

interface BarcodeScannerModalProps {
  open: boolean;
  onDetected: (barcode: string) => void;
  onClose: () => void;
}

export function BarcodeScannerModal({
  open,
  onDetected,
  onClose,
}: BarcodeScannerModalProps) {
  const { t } = useLanguage();
  const reactId = useId();
  const containerId = `pos-barcode-scanner-${reactId.replace(/:/g, "")}`;
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const handledRef = useRef(false);
  const onDetectedRef = useRef(onDetected);
  const onCloseRef = useRef(onClose);
  const tRef = useRef(t);

  useEffect(() => {
    onDetectedRef.current = onDetected;
    onCloseRef.current = onClose;
    tRef.current = t;
  }, [onDetected, onClose, t]);

  const [cameraError, setCameraError] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [scanningPhoto, setScanningPhoto] = useState(false);
  const [manualCode, setManualCode] = useState("");

  useEffect(() => {
    if (!open) return;

    let cancelled = false;
    handledRef.current = false;
    setCameraError(null);
    setPhotoError(null);
    setScanningPhoto(false);
    setManualCode("");

    const canUseCamera =
      typeof navigator !== "undefined" &&
      Boolean(navigator.mediaDevices?.getUserMedia);

    if (!canUseCamera) {
      setCameraError(tRef.current("scanner.errUnavailable"));
      return;
    }

    const startScanner = async () => {
      setStarting(true);
      try {
        const {
          Html5Qrcode: Html5QrcodeCtor,
          Html5QrcodeSupportedFormats,
        } = await import("html5-qrcode");
        if (cancelled) return;
        const scanner = new Html5QrcodeCtor(containerId, {
          verbose: false,
          formatsToSupport: [
            Html5QrcodeSupportedFormats.EAN_13,
            Html5QrcodeSupportedFormats.EAN_8,
            Html5QrcodeSupportedFormats.CODE_128,
            Html5QrcodeSupportedFormats.CODE_39,
            Html5QrcodeSupportedFormats.UPC_A,
            Html5QrcodeSupportedFormats.UPC_E,
            Html5QrcodeSupportedFormats.QR_CODE,
          ],
          experimentalFeatures: {
            useBarCodeDetectorIfSupported: true,
          },
        });
        scannerRef.current = scanner;

        await scanner.start(
          { facingMode: "environment" },
          {
            fps: 10,
            qrbox: { width: 260, height: 110 },
            disableFlip: false,
            videoConstraints: {
              facingMode: "environment",
              width: { ideal: 1280 },
              height: { ideal: 720 },
            },
          },
          (decodedText) => {
            if (handledRef.current || cancelled) return;
            const code = decodedText.trim();
            if (!code) return;
            handledRef.current = true;
            onDetectedRef.current(code);
            onCloseRef.current();
          },
          () => {
            // Ignore per-frame decode misses
          },
        );
      } catch (err) {
        if (!cancelled) {
          const message =
            err instanceof Error && err.message ? err.message : "";
          if (/permission|denied|NotAllowed/i.test(message)) {
            setCameraError(tRef.current("scanner.errDenied"));
          } else if (/NotFound|no camera|device/i.test(message)) {
            setCameraError(tRef.current("scanner.errNotFound"));
          } else {
            setCameraError(tRef.current("scanner.errGeneric"));
          }
        }
      } finally {
        if (!cancelled) setStarting(false);
      }
    };

    void startScanner();

    return () => {
      cancelled = true;
      const instance = scannerRef.current;
      scannerRef.current = null;
      if (instance) {
        const stopPromise = instance.isScanning
          ? instance.stop().catch(() => {})
          : Promise.resolve();
        void stopPromise.finally(() => {
          try {
            instance.clear();
          } catch {
            // ignore cleanup errors if container already unmounted
          }
        });
      }
    };
  }, [open, containerId]);

  if (!open) return null;

  const handlePhotoScanSelected = async (
    event: ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setPhotoError(null);
    setCameraError(null);
    setScanningPhoto(true);

    try {
      let scanner = scannerRef.current;
      if (scanner && scanner.isScanning) {
        await scanner.stop().catch(() => {});
      }

      if (!scanner) {
        const {
          Html5Qrcode: Html5QrcodeCtor,
          Html5QrcodeSupportedFormats,
        } = await import("html5-qrcode");
        scanner = new Html5QrcodeCtor(containerId, {
          verbose: false,
          formatsToSupport: [
            Html5QrcodeSupportedFormats.EAN_13,
            Html5QrcodeSupportedFormats.EAN_8,
            Html5QrcodeSupportedFormats.CODE_128,
            Html5QrcodeSupportedFormats.CODE_39,
            Html5QrcodeSupportedFormats.UPC_A,
            Html5QrcodeSupportedFormats.UPC_E,
            Html5QrcodeSupportedFormats.QR_CODE,
          ],
          experimentalFeatures: {
            useBarCodeDetectorIfSupported: true,
          },
        });
        scannerRef.current = scanner;
      }

      const decodedText = await scanner.scanFile(file, true);
      const code = decodedText.trim();
      if (!code) {
        setPhotoError(t("scanner.photoNotFound"));
        return;
      }
      handledRef.current = true;
      onDetectedRef.current(code);
      onCloseRef.current();
    } catch {
      setPhotoError(t("scanner.photoNotFound"));
    } finally {
      setScanningPhoto(false);
    }
  };

  const handleManualSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = manualCode.trim();
    if (!trimmed) return;
    onDetected(trimmed);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-slate-900/60 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="barcode-modal-title"
    >
      <div className="pb-safe w-full max-w-md rounded-t-2xl border border-slate-200 bg-white p-4 shadow-xl sm:rounded-2xl">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <ScanLine className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h2
                id="barcode-modal-title"
                className="text-base font-bold text-slate-900 leading-relaxed"
              >
                {t("scanner.title")}
              </h2>
              <p className="text-xs text-slate-500 leading-relaxed">
                {t("scanner.subtitle")}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("common.close")}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-950">
          <div
            id={containerId}
            className={cameraError ? "hidden" : "min-h-[220px] w-full"}
          />
          {cameraError ? (
            <div className="flex min-h-[180px] flex-col items-center justify-center gap-2 bg-slate-50 px-5 py-6 text-center">
              <CameraOff className="h-8 w-8 text-amber-600" />
              <p className="text-sm font-medium leading-relaxed text-slate-700">
                {cameraError}
              </p>
            </div>
          ) : starting || scanningPhoto ? (
            <div className="absolute inset-0 flex items-center justify-center gap-2 bg-slate-950/70 text-sm font-medium text-white">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>
                {scanningPhoto
                  ? t("scanner.scanningPhoto")
                  : t("scanner.starting")}
              </span>
            </div>
          ) : null}
        </div>

        <input
          ref={photoInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={(e) => void handlePhotoScanSelected(e)}
          className="hidden"
        />

        <div className="mt-3">
          <button
            type="button"
            disabled={scanningPhoto}
            onClick={() => photoInputRef.current?.click()}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-4 text-sm font-semibold text-slate-800 transition-colors hover:border-emerald-600 hover:bg-emerald-50 hover:text-emerald-800 disabled:opacity-50 leading-relaxed"
          >
            {scanningPhoto ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Camera className="h-4 w-4" />
            )}
            <span>
              {scanningPhoto
                ? t("scanner.scanningPhoto")
                : t("scanner.scanFromPhoto")}
            </span>
          </button>
          {photoError ? (
            <p className="mt-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium leading-relaxed text-amber-900">
              {photoError}
            </p>
          ) : null}
        </div>

        <form onSubmit={handleManualSubmit} className="mt-4">
          <label
            htmlFor="manual-barcode-input"
            className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-600 leading-relaxed"
          >
            <Keyboard className="h-3.5 w-3.5" />
            {t("scanner.manualLabel")}
          </label>
          <div className="flex gap-2">
            <input
              id="manual-barcode-input"
              type="text"
              inputMode="text"
              autoComplete="off"
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              placeholder="e.g. 4901991000016"
              className="min-h-[44px] flex-1 rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            />
            <button
              type="submit"
              disabled={!manualCode.trim()}
              className="min-h-[44px] shrink-0 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:bg-slate-300"
            >
              {t("common.use")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
