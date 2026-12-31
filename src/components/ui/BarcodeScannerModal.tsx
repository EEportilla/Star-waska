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
  Volume2,
  VolumeX,
  Keyboard,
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

function getAudioContextConstructor(): typeof AudioContext | null {
  if (typeof window === "undefined") return null;
  return (
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext ||
    null
  );
}

export function BarcodeScannerModal({
  isOpen,
  onClose,
  onScan,
  title = "Escanear Código de Barras",
  subtitle = "Apunta la cámara al código de barras del producto",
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
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [showManualInput, setShowManualInput] = useState(false);
  const [feedback, setFeedback] = useState<BarcodeScanFeedback | null>(null);
  const [flashState, setFlashState] = useState<"idle" | "success" | "error">("idle");
  const [scanCount, setScanCount] = useState(0);
  const [manualCode, setManualCode] = useState("");

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const isRunningRef = useRef(false);
  const startPromiseRef = useRef<Promise<unknown> | null>(null);
  const stopPromiseRef = useRef<Promise<void> | null>(null);
  const lastScannedRef = useRef<{ code: string; time: number }>({ code: "", time: 0 });
  const audioCtxRef = useRef<AudioContext | null>(null);
  const flashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const soundEnabledRef = useRef(soundEnabled);
  const onScanRef = useRef(onScan);
  const onCloseRef = useRef(onClose);
  const continuousRef = useRef(continuous);
  const sessionVersionRef = useRef(0);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    onScanRef.current = onScan;
  }, [onScan]);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    continuousRef.current = continuous;
  }, [continuous]);

  // Crea o reanuda un AudioContext persistente (necesario para Chrome Android / Safari iOS)
  const ensureAudioContext = useCallback((): AudioContext | null => {
    const AudioCtx = getAudioContextConstructor();
    if (!AudioCtx) return null;
    try {
      if (!audioCtxRef.current || audioCtxRef.current.state === "closed") {
        audioCtxRef.current = new AudioCtx();
      }
      if (audioCtxRef.current.state === "suspended") {
        void audioCtxRef.current.resume().catch(() => {});
      }
      return audioCtxRef.current;
    } catch {
      return null;
    }
  }, []);

  // Sonido tipo escáner de caja: doble beep agudo para éxito, tono grave para error/advertencia
  const playScanSound = useCallback(
    (status: "success" | "warning" | "error") => {
      if (!soundEnabledRef.current) return;
      const ctx = ensureAudioContext();
      if (!ctx) return;

      const triggerTone = () => {
        try {
          const now = ctx.currentTime;
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.connect(gain);
          gain.connect(ctx.destination);

          if (status === "success") {
            osc.type = "sine";
            osc.frequency.setValueAtTime(1180, now);
            osc.frequency.setValueAtTime(1580, now + 0.06);
            gain.gain.setValueAtTime(0.18, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
            osc.start(now);
            osc.stop(now + 0.15);
          } else {
            osc.type = "triangle";
            osc.frequency.setValueAtTime(310, now);
            osc.frequency.setValueAtTime(240, now + 0.09);
            gain.gain.setValueAtTime(0.16, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
            osc.start(now);
            osc.stop(now + 0.21);
          }
        } catch {
          // Audio no disponible
        }
      };

      if (ctx.state === "suspended") {
        void ctx
          .resume()
          .then(triggerTone)
          .catch(() => {});
      } else {
        triggerTone();
      }
    },
    [ensureAudioContext]
  );

  // Desbloquear AudioContext en el primer toque dentro del modal (política de autoplay móvil)
  useEffect(() => {
    if (!isOpen) return;
    ensureAudioContext();
    const unlock = () => {
      ensureAudioContext();
    };
    window.addEventListener("pointerdown", unlock, { passive: true, once: true });
    return () => {
      window.removeEventListener("pointerdown", unlock);
    };
  }, [isOpen, ensureAudioContext]);

  useEffect(() => {
    return () => {
      if (flashTimerRef.current) {
        clearTimeout(flashTimerRef.current);
        flashTimerRef.current = null;
      }
      if (audioCtxRef.current && audioCtxRef.current.state !== "closed") {
        void audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, []);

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
      const status: "success" | "warning" | "error" = result ? result.status : "success";

      playScanSound(status);
      if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
        try {
          navigator.vibrate(status === "success" ? 75 : [60, 40, 60]);
        } catch {
          // Vibración no disponible
        }
      }

      setFlashState(status === "success" ? "success" : "error");
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
      flashTimerRef.current = setTimeout(() => {
        setFlashState("idle");
        flashTimerRef.current = null;
      }, 450);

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
    [stopScanner, playScanSound]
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
      setFlashState("idle");
      setScanCount(0);
      setManualCode("");
      setShowManualInput(false);
      setIsInsecureContext(false);
      return;
    }

    sessionVersionRef.current += 1;
    const currentVersion = sessionVersionRef.current;

    if (typeof window !== "undefined" && !window.isSecureContext) {
      setIsInsecureContext(true);
      setShowManualInput(true);
      setCameraError(
        "El navegador requiere HTTPS para activar la cámara desde el celular. Usa localhost, HTTPS en producción o ingresa el código manualmente abajo."
      );
      return;
    }

    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setShowManualInput(true);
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

        let targetCameraId = selectedCameraId;
        try {
          const detectedCameras = await Html5QrcodeClass.getCameras();
          if (cancelled || sessionVersionRef.current !== currentVersion) return;
          setCameras(detectedCameras);
          if (!targetCameraId && detectedCameras.length > 0) {
            const backCam = detectedCameras.find((c) =>
              /back|rear|trasera|environment/i.test(c.label)
            );
            targetCameraId = backCam
              ? backCam.id
              : detectedCameras[detectedCameras.length - 1].id;
          }
        } catch {
          // Continuar con facingMode: environment
        }

        const container = document.getElementById(readerElementId);
        if (!container || cancelled || sessionVersionRef.current !== currentVersion) return;

        const instance = new Html5QrcodeClass(readerElementId, {
          verbose: false,
          experimentalFeatures: {
            useBarCodeDetectorIfSupported: true,
          },
          formatsToSupport: [
            Html5QrcodeSupportedFormats.EAN_13,
            Html5QrcodeSupportedFormats.EAN_8,
            Html5QrcodeSupportedFormats.UPC_A,
            Html5QrcodeSupportedFormats.CODE_128,
            Html5QrcodeSupportedFormats.QR_CODE,
          ],
        });
        scannerRef.current = instance;

        // html5-qrcode exige que el 1er argumento sea string (deviceId) o { facingMode } con 1 sola clave;
        // las restricciones de resolución van en videoConstraints dentro del 2do argumento.
        const cameraConfig: string | { facingMode: string } = targetCameraId
          ? targetCameraId
          : { facingMode: "environment" };

        const videoConstraints: MediaTrackConstraints = targetCameraId
          ? {
              deviceId: { exact: targetCameraId },
              width: { ideal: 640 },
              height: { ideal: 480 },
            }
          : {
              facingMode: "environment",
              width: { ideal: 640 },
              height: { ideal: 480 },
            };

        const startPromise = instance.start(
          cameraConfig,
          {
            fps: 5,
            disableFlip: true,
            qrbox: { width: 250, height: 130 },
            videoConstraints,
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
        setShowManualInput(true);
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

  const handleToggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    soundEnabledRef.current = next;
    if (next) {
      ensureAudioContext();
      playScanSound("success");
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
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/75"
    >
      <div className="bg-white border border-slate-200 rounded-t-2xl sm:rounded-2xl shadow-2xl w-full sm:max-w-md max-h-[94dvh] overflow-hidden flex flex-col">
        {/* Header B2B Light UI compacto */}
        <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2 flex-shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-primary text-emerald-400 flex items-center justify-center flex-shrink-0">
              <Camera className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3
                id="barcode-scanner-modal-title"
                className="text-sm font-black text-slate-900 truncate"
              >
                {title}
              </h3>
              <p className="text-[11px] text-slate-500 font-medium truncate">
                {subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-shrink-0">
            {/* Toggle de Sonido Beep */}
            <button
              type="button"
              onClick={handleToggleSound}
              aria-label={soundEnabled ? "Silenciar sonido de escaneo" : "Activar sonido de escaneo"}
              title={soundEnabled ? "Sonido activado" : "Sonido silenciado"}
              className={`w-9 h-9 rounded-xl border flex items-center justify-center transition-colors ${
                soundEnabled
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                  : "bg-slate-100 text-slate-500 border-slate-200 hover:bg-slate-200"
              }`}
            >
              {soundEnabled ? (
                <Volume2 className="w-4 h-4" />
              ) : (
                <VolumeX className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar escáner de cámara"
              className="w-9 h-9 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 flex items-center justify-center transition-colors shadow-sm"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-3.5 sm:p-4 overflow-y-auto space-y-3 flex-1">
          {/* Visor de cámara protagonista con flash visual de confirmación */}
          <div
            className={`relative rounded-xl overflow-hidden border-2 bg-slate-100 aspect-[4/3] w-full flex items-center justify-center transition-colors duration-200 ${
              flashState === "success"
                ? "border-emerald-500 ring-4 ring-emerald-500/20"
                : flashState === "error"
                  ? "border-rose-500 ring-4 ring-rose-500/20"
                  : "border-slate-200"
            }`}
          >
            <div
              id={readerElementId}
              className="w-full h-full [&_video]:w-full [&_video]:h-full [&_video]:object-cover"
            />

            {isInitializing && !cameraError && (
              <div className="absolute inset-0 bg-zinc-50/90 flex flex-col items-center justify-center gap-2 text-zinc-600">
                <Loader2 className="w-6 h-6 animate-spin text-zinc-900" />
                <span className="text-xs font-bold">Iniciando cámara trasera...</span>
              </div>
            )}

            {cameraError && (
              <div className="absolute inset-0 bg-slate-50 p-4 flex flex-col items-center justify-center text-center space-y-2.5">
                <div className="w-11 h-11 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center">
                  {isInsecureContext ? (
                    <ShieldAlert className="w-5 h-5" />
                  ) : (
                    <AlertCircle className="w-5 h-5" />
                  )}
                </div>
                <p className="text-xs font-bold text-slate-800 leading-relaxed max-w-xs">
                  {cameraError}
                </p>
                {!isInsecureContext && (
                  <button
                    type="button"
                    onClick={() => setRetryCounter((prev) => prev + 1)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-100 shadow-sm"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Reintentar cámara</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Barra de controles rápidos bajo la cámara (Selector, Linterna, Manual) */}
          <div className="flex flex-wrap items-center gap-2">
            {cameras.length > 1 && !cameraError && (
              <select
                aria-label="Seleccionar cámara"
                value={selectedCameraId || ""}
                onChange={(e) => setSelectedCameraId(e.target.value || null)}
                className="flex-1 min-w-[140px] text-xs bg-white border border-zinc-300 rounded-xl px-2.5 py-2 text-zinc-800 focus:outline-none focus:ring-2 focus:ring-zinc-900/20"
              >
                <option value="">Cámara trasera auto</option>
                {cameras.map((cam, idx) => (
                  <option key={cam.id} value={cam.id}>
                    {cam.label || `Cámara ${idx + 1}`}
                  </option>
                ))}
              </select>
            )}

            {torchSupported && !cameraError && (
              <button
                type="button"
                onClick={handleToggleTorch}
                className={`px-3 py-2 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition-colors ${
                  torchOn
                    ? "bg-primary text-white border-primary shadow-sm"
                    : "bg-zinc-100 text-zinc-700 border-zinc-200 hover:bg-zinc-200"
                }`}
              >
                {torchOn ? (
                  <>
                    <FlashlightOff className="w-3.5 h-3.5" />
                    <span>Luz OFF</span>
                  </>
                ) : (
                  <>
                    <Flashlight className="w-3.5 h-3.5" />
                    <span>Linterna</span>
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowManualInput((prev) => !prev)}
              className={`px-3 py-2 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition-colors ${
                showManualInput
                  ? "bg-slate-900 text-white border-slate-900"
                  : "bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200"
              }`}
            >
              <Keyboard className="w-3.5 h-3.5" />
              <span>Manual</span>
            </button>
          </div>

          {/* Feedback en vivo del último código escaneado */}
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

          {/* Respaldo manual colapsable (se abre automático si falla cámara) */}
          {showManualInput && (
            <form
              onSubmit={handleManualSubmit}
              className="pt-2 border-t border-slate-200 space-y-1.5"
            >
              <label
                htmlFor={`${readerElementId}-manual`}
                className="text-[11px] font-bold text-slate-600 block"
              >
                Ingresar código manualmente:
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
                    className="w-full pl-9 pr-3 py-2 text-xs font-mono bg-white border border-zinc-300 rounded-xl text-zinc-900 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-zinc-900/20 focus:border-zinc-900"
                  />
                </div>
                <button
                  type="submit"
                  disabled={!manualCode.trim()}
                  className="px-4 py-2 min-h-[38px] rounded-xl bg-primary hover:bg-primary-hover disabled:opacity-40 text-white text-xs font-black shadow-sm transition-colors"
                >
                  Usar
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Footer en modo continuo */}
        {continuous && (
          <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3 flex-shrink-0">
            <span className="text-xs text-slate-600 font-semibold">
              {scanCount > 0
                ? `${scanCount} ${scanCount === 1 ? "lectura" : "lecturas"} en esta sesión`
                : "Apunta al código para sumar al carrito"}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 min-h-[42px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-black shadow-sm"
            >
              Listo
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
