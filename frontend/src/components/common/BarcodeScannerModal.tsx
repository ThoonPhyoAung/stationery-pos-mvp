import { CameraOff, Keyboard, ScanLine, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import type { Html5Qrcode } from "html5-qrcode";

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
  const reactId = useId();
  const containerId = `pos-barcode-scanner-${reactId.replace(/:/g, "")}`;
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const handledRef = useRef(false);
  const onDetectedRef = useRef(onDetected);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onDetectedRef.current = onDetected;
    onCloseRef.current = onClose;
  }, [onDetected, onClose]);

  const [cameraError, setCameraError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [manualCode, setManualCode] = useState("");

  useEffect(() => {
    if (!open) return;

    let cancelled = false;
    handledRef.current = false;
    setCameraError(null);
    setManualCode("");

    const canUseCamera =
      typeof navigator !== "undefined" &&
      Boolean(navigator.mediaDevices?.getUserMedia);

    if (!canUseCamera) {
      setCameraError(
        "Camera access is unavailable on this browser or insecure connection. Enter the barcode below.",
      );
      return;
    }

    const startScanner = async () => {
      setStarting(true);
      try {
        const { Html5Qrcode: Html5QrcodeCtor } = await import("html5-qrcode");
        if (cancelled) return;
        const scanner = new Html5QrcodeCtor(containerId, { verbose: false });
        scannerRef.current = scanner;

        await scanner.start(
          { facingMode: "environment" },
          {
            fps: 10,
            qrbox: { width: 240, height: 140 },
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
            err instanceof Error && err.message
              ? err.message
              : "Could not access the camera.";
          if (/permission|denied|NotAllowed/i.test(message)) {
            setCameraError(
              "Camera permission was denied. Allow camera access in browser settings or type the barcode below.",
            );
          } else if (/NotFound|no camera|device/i.test(message)) {
            setCameraError(
              "No camera was detected on this device. Enter the barcode manually below.",
            );
          } else {
            setCameraError(
              "Camera could not start. Enter the barcode manually below.",
            );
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
        instance
          .stop()
          .catch(() => {})
          .finally(() => {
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
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <ScanLine className="h-5 w-5" />
            </span>
            <div>
              <h2
                id="barcode-modal-title"
                className="text-base font-bold text-slate-900"
              >
                Scan Barcode
              </h2>
              <p className="text-xs text-slate-500">
                Point camera at item barcode or type it manually
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close barcode scanner"
            className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-950">
          {cameraError ? (
            <div className="flex min-h-[180px] flex-col items-center justify-center gap-2 bg-slate-50 px-5 py-6 text-center">
              <CameraOff className="h-8 w-8 text-amber-600" />
              <p className="text-sm font-medium leading-relaxed text-slate-700">
                {cameraError}
              </p>
            </div>
          ) : (
            <>
              <div id={containerId} className="min-h-[220px] w-full" />
              {starting ? (
                <div className="absolute inset-0 flex items-center justify-center bg-slate-950/70 text-sm font-medium text-white">
                  Starting camera...
                </div>
              ) : null}
            </>
          )}
        </div>

        <form onSubmit={handleManualSubmit} className="mt-4">
          <label
            htmlFor="manual-barcode-input"
            className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-600"
          >
            <Keyboard className="h-3.5 w-3.5" />
            Manual barcode entry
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
              Use
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
