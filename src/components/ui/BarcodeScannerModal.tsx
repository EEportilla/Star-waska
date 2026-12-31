"use client";

import { useEffect, useId, useRef, useState, useCallback } from "react";
import {
  Camera,
  X,
  Flashlight,
  FlashlightOff,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  AlertTriangle,
  Barcode,
  Loader2,
  ShieldAlert,
} from "lucide-react";
import type { Html5Qrcode, CameraDevice } from "html5-qrcode";

export interface BarcodeScanFeedback {
  status: "success" | "warning" | "error";
  message: string;
}

interface BarcodeScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onScan: (code: string) => BarcodeScanFeedback | void;
  title?: string;
  subtitle?: string;
  continuous?: boolean;
}

const SCAN_COOLDOWN_MS = 1500;

function playBeep(isSuccess: boolean) {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(isSuccess ? 980 : 320, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.1);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.1);
    let closed = false;
    const closeCtx = () => {
      if (closed) return;
      closed = true;
      void ctx.close().catch(() => {});
    };
    osc.onended = closeCtx;
    setTimeout(closeCtx, 500);
  } catch {
    // Audio bloqueado por política del navegador
  }
}

export function BarcodeScannerModal({
  isOpen,
  onClose,
  onScan,
  title = "Escanear Código de Barras",
  subtitle = "Apunta la cámara trasera al código de barras del producto o caja.",
  continuous = false,
}: BarcodeScannerModalProps) {
  const reactId = useId();
  const readerElementId = `starwaska-barcode-${reactId.replace(/[^a-zA-Z0-9_-]/g, "")}`;

  const [cameras, setCameras] = useState<CameraDevice[]>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string | null>(null);
  const [retryCounter, setRetryCounter] = useState(0);
  const [isInitializing, setIsInitializing] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isInsecureContext, setIsInsecureContext] = useState(false);
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [feedback, setFeedback] = useState<BarcodeScanFeedback | null>(null);
  const [scanCount, setScanCount] = useState(0);
  const [manualCode, setManualCode] = useState("");

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const isRunningRef = useRef(false);
  const startPromiseRef = useRef<Promise<unknown> | null>(null);
  const stopPromiseRef = useRef<Promise<void> | null>(null);
  const lastScannedRef = useRef<{ code: string; time: number }>({ code: "", time: 0 });
  const onScanRef = useRef(onScan);
  const onCloseRef = useRef(onClose);
  const continuousRef = useRef(continuous);
  const sessionVersionRef = useRef(0);

  useEffect(() => {
    onScanRef.current = onScan;
  }, [onScan]);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    continuousRef.current = continuous;
  }, [continuous]);

  const stopScanner = useCallback(async () => {
    if (stopPromiseRef.current) {
      await stopPromiseRef.current;
      return;
    }

    const doStop = async () => {
      if (startPromiseRef.current) {
        try {
          await startPromiseRef.current;
        } catch {
          // Ignorar fallo previo de arranque
        }
        startPromiseRef.current = null;
      }

      const instance = scannerRef.current;
      scannerRef.current = null;

      if (instance) {
        try {
          if (isRunningRef.current) {
            await instance.stop();
          }
        } catch {
          // Ya estaba detenido
        }
        try {
          instance.clear();
        } catch {
          // Contenedor ya desmontado
        }
      }

      isRunningRef.current = false;
      setTorchSupported(false);
      setTorchOn(false);
    };

    const promise = doStop().finally(() => {
      stopPromiseRef.current = null;
    });
    stopPromiseRef.current = promise;
    await promise;
  }, []);

  const handleDecodedCode = useCallback(
    (rawCode: string, fromManual = false) => {
      const cleanCode = rawCode.trim();
      if (!cleanCode) return;

      const now = Date.now();
      if (
        !fromManual &&
        lastScannedRef.current.code === cleanCode &&
        now - lastScannedRef.current.time < SCAN_COOLDOWN_MS
      ) {
        return;
      }
      lastScannedRef.current = { code: cleanCode, time: now };

      const result = onScanRef.current(cleanCode);
      const isOk = !result || result.status === "success";

      playBeep(isOk);
      if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
        try {
          navigator.vibrate(isOk ? 70 : [60, 40, 60]);
        } catch {
          // Vibración no disponible
        }
      }

      setScanCount((prev) => prev + 1);
      if (result) {
        setFeedback(result);
      } else {
        setFeedback({
          status: "success",
          message: `Código leído: ${cleanCode}`,
        });
      }

      if (!continuousRef.current) {
        sessionVersionRef.current += 1;
        void stopScanner().finally(() => {
          onCloseRef.current();
        });
      }
    },
    [stopScanner]
  );

  // Cerrar con tecla Escape
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onCloseRef.current();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  // Inicializar / detener cámara al abrir o cambiar cámara seleccionada
  useEffect(() => {
    if (!isOpen) {
      sessionVersionRef.current += 1;
      lastScannedRef.current = { code: "", time: 0 };
      void stopScanner();
      setCameraError(null);
      setFeedback(null);
      setScanCount(0);
      setManualCode("");
      setIsInsecureContext(false);
      return;
    }

    sessionVersionRef.current += 1;
    const currentVersion = sessionVersionRef.current;

    if (typeof window !== "undefined" && !window.isSecureContext) {
      setIsInsecureContext(true);
      setCameraError(
        "El navegador requiere HTTPS para activar la cámara desde el celular. Usa localhost, HTTPS en producción o ingresa el código manualmente abajo."
      );
      return;
    }

    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        "Este dispositivo o navegador no soporta acceso a cámara web. Puedes ingresar el código manualmente abajo."
      );
      return;
    }

    let cancelled = false;

    const startCamera = async () => {
      setIsInitializing(true);
      setCameraError(null);
      setTorchSupported(false);
      setTorchOn(false);

      await stopScanner();
      if (cancelled || sessionVersionRef.current !== currentVersion) return;

      try {
        const mod = await import("html5-qrcode");
        if (cancelled || sessionVersionRef.current !== currentVersion) return;

        const { Html5Qrcode: Html5QrcodeClass, Html5QrcodeSupportedFormats } = mod;

        // Obtener listado de cámaras (opcional, puede fallar antes de otorgar permiso en algunos iOS)
        let targetCameraId = selectedCameraId;
        try {
          const detectedCameras = await Html5QrcodeClass.getCameras();
          if (cancelled || sessionVersionRef.current !== currentVersion) return;
          setCameras(detectedCameras);
          if (!targetCameraId && detectedCameras.length > 0) {
            const backCam = detectedCameras.find((c) =>
              /back|rear|trasera|environment/i.test(c.label)
            );
            targetCameraId = backCam ? backCam.id : detectedCameras[detectedCameras.length - 1].id;
          }
        } catch {
          // Continuar con facingMode: environment
        }

        const container = document.getElementById(readerElementId);
        if (!container || cancelled || sessionVersionRef.current !== currentVersion) return;

        const instance = new Html5QrcodeClass(readerElementId, {
          verbose: false,
          formatsToSupport: [
            Html5QrcodeSupportedFormats.EAN_13,
            Html5QrcodeSupportedFormats.EAN_8,
            Html5QrcodeSupportedFormats.UPC_A,
            Html5QrcodeSupportedFormats.UPC_E,
            Html5QrcodeSupportedFormats.CODE_128,
            Html5QrcodeSupportedFormats.CODE_39,
            Html5QrcodeSupportedFormats.ITF,
            Html5QrcodeSupportedFormats.QR_CODE,
          ],
        });
        scannerRef.current = instance;

        const cameraConfig: string | MediaTrackConstraints = targetCameraId
          ? targetCameraId
          : { facingMode: "environment" };

        const startPromise = instance.start(
          cameraConfig,
          {
            fps: 10,
            qrbox: { width: 260, height: 140 },
            aspectRatio: 1.5,
          },
          (decodedText) => {
            if (sessionVersionRef.current !== currentVersion) return;
            handleDecodedCode(decodedText, false);
          },
          () => {
            // Frame sin código detectado (normal)
          }
        );

        startPromiseRef.current = startPromise;
        await startPromise;
        startPromiseRef.current = null;

        if (cancelled || sessionVersionRef.current !== currentVersion) {
          isRunningRef.current = true;
          await stopScanner();
          return;
        }

        isRunningRef.current = true;

        // Verificar soporte de linterna (Torch)
        try {
          const capabilities = instance.getRunningTrackCameraCapabilities();
          const torchFeature = capabilities?.torchFeature?.();
          if (torchFeature && torchFeature.isSupported()) {
            setTorchSupported(true);
          }
        } catch {
          setTorchSupported(false);
        }
      } catch (err) {
        if (cancelled || sessionVersionRef.current !== currentVersion) return;
        const msg = (err instanceof Error ? err.message : String(err ?? "")).toLowerCase();
        if (msg.includes("permission") || msg.includes("notallowed")) {
          setCameraError(
            "Permiso de cámara denegado. Habilita el acceso a la cámara en los ajustes del navegador o ingresa el código manualmente."
          );
        } else if (msg.includes("notfound") || msg.includes("no camera")) {
          setCameraError(
            "No se detectó ninguna cámara disponible en este dispositivo. Puedes ingresar el código manualmente."
          );
        } else {
          setCameraError(
            "No se pudo iniciar la cámara en este momento. Verifica permisos o ingresa el código manualmente."
          );
        }
      } finally {
        if (!cancelled && sessionVersionRef.current === currentVersion) {
          setIsInitializing(false);
        }
      }
    };

    void startCamera();

    return () => {
      cancelled = true;
      sessionVersionRef.current += 1;
      void stopScanner();
    };
  }, [isOpen, selectedCameraId, retryCounter, readerElementId, stopScanner, handleDecodedCode]);

  const handleToggleTorch = async () => {
    const instance = scannerRef.current;
    if (!instance || !isRunningRef.current || !torchSupported) return;
    try {
      const capabilities = instance.getRunningTrackCameraCapabilities();
      const torchFeature = capabilities?.torchFeature?.();
      if (torchFeature && torchFeature.isSupported()) {
        const nextState = !torchOn;
        await torchFeature.apply(nextState);
        setTorchOn(nextState);
      }
    } catch {
      setTorchSupported(false);
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualCode.trim()) return;
    handleDecodedCode(manualCode, true);
    setManualCode("");
  };

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="barcode-scanner-modal-title"
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm"
    >
      <div className="bg-white border border-slate-200 rounded-2xl shadow-2xl w-full max-w-md max-h-[92vh] overflow-hidden flex flex-col">
        {/* Header B2B Light UI */}
        <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-800 border border-amber-200 flex items-center justify-center flex-shrink-0">
              <Camera className="w-4 h-4" />
            </div>
            <div>
              <h3
                id="barcode-scanner-modal-title"
                className="text-sm font-black text-slate-900"
              >
                {title}
              </h3>
              <p className="text-[11px] text-slate-500 font-medium">{subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar escáner de cámara"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4">
          {/* Controles de cámara y linterna */}
          {(cameras.length > 1 || torchSupported) && !cameraError && (
            <div className="flex items-center justify-between gap-2">
              {cameras.length > 1 ? (
                <select
                  aria-label="Seleccionar cámara"
                  value={selectedCameraId || ""}
                  onChange={(e) => setSelectedCameraId(e.target.value || null)}
                  className="flex-1 text-xs bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/30"
                >
                  <option value="">Cámara trasera automática</option>
                  {cameras.map((cam, idx) => (
                    <option key={cam.id} value={cam.id}>
                      {cam.label || `Cámara ${idx + 1}`}
                    </option>
                  ))}
                </select>
              ) : (
                <span className="text-[11px] font-semibold text-slate-500">
                  Enfoque automático activo
                </span>
              )}

              {torchSupported && (
                <button
                  type="button"
                  onClick={handleToggleTorch}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border flex items-center gap-1 transition-colors ${
                    torchOn
                      ? "bg-amber-600 text-white border-amber-600"
                      : "bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200"
                  }`}
                >
                  {torchOn ? (
                    <>
                      <FlashlightOff className="w-3.5 h-3.5" />
                      <span>Apagar luz</span>
                    </>
                  ) : (
                    <>
                      <Flashlight className="w-3.5 h-3.5" />
                      <span>Linterna</span>
                    </>
                  )}
                </button>
              )}
            </div>
          )}

          {/* Visor de cámara */}
          <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-100 min-h-[240px] flex items-center justify-center">
            <div id={readerElementId} className="w-full" />

            {isInitializing && !cameraError && (
              <div className="absolute inset-0 bg-slate-50/90 flex flex-col items-center justify-center gap-2 text-slate-600">
                <Loader2 className="w-6 h-6 animate-spin text-amber-600" />
                <span className="text-xs font-bold">Iniciando cámara...</span>
              </div>
            )}

            {cameraError && (
              <div className="p-5 text-center space-y-2.5 max-w-xs">
                <div className="w-11 h-11 mx-auto rounded-xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center">
                  {isInsecureContext ? (
                    <ShieldAlert className="w-5 h-5" />
                  ) : (
                    <AlertCircle className="w-5 h-5" />
                  )}
                </div>
                <p className="text-xs font-bold text-slate-800 leading-relaxed">
                  {cameraError}
                </p>
                {!isInsecureContext && (
                  <button
                    type="button"
                    onClick={() => setRetryCounter((prev) => prev + 1)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Reintentar cámara</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Feedback en vivo (especialmente útil en modo continuo POS) */}
          {feedback && (
            <div
              role="status"
              className={`p-3 rounded-xl border text-xs font-bold flex items-center gap-2 ${
                feedback.status === "success"
                  ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                  : feedback.status === "warning"
                    ? "bg-amber-50 border-amber-200 text-amber-900"
                    : "bg-rose-50 border-rose-200 text-rose-800"
              }`}
            >
              {feedback.status === "success" ? (
                <CheckCircle2 className="w-4 h-4 flex-shrink-0 text-emerald-600" />
              ) : feedback.status === "warning" ? (
                <AlertTriangle className="w-4 h-4 flex-shrink-0 text-amber-600" />
              ) : (
                <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-600" />
              )}
              <span className="flex-1">{feedback.message}</span>
              {continuous && scanCount > 0 && (
                <span
                  className={`text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/80 border ${
                    feedback.status === "success"
                      ? "border-emerald-200"
                      : feedback.status === "warning"
                        ? "border-amber-200"
                        : "border-rose-200"
                  }`}
                >
                  #{scanCount}
                </span>
              )}
            </div>
          )}

          {/* Respaldo manual rápido */}
          <form
            onSubmit={handleManualSubmit}
            className="pt-3 border-t border-slate-200 space-y-1.5"
          >
            <label
              htmlFor={`${readerElementId}-manual`}
              className="text-[11px] font-bold text-slate-600 block"
            >
              ¿Etiqueta dañada? Ingresa el código manualmente:
            </label>
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Barcode className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  id={`${readerElementId}-manual`}
                  type="text"
                  value={manualCode}
                  onChange={(e) => setManualCode(e.target.value)}
                  placeholder="Ej. 7750243000123"
                  className="w-full pl-9 pr-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/25 focus:border-amber-500"
                />
              </div>
              <button
                type="submit"
                disabled={!manualCode.trim()}
                className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-40 text-white text-xs font-black shadow-sm transition-colors"
              >
                Usar
              </button>
            </div>
          </form>
        </div>

        {/* Footer en modo continuo */}
        {continuous && (
          <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2">
            <span className="text-[11px] text-slate-500 font-medium">
              Modo continuo activo · escanea varios productos seguidos
            </span>
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold"
            >
              Listo
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
