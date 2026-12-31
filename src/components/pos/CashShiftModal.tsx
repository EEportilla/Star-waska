"use client";

import { useEffect, useState } from "react";
import {
  X,
  LockOpen,
  Lock,
  Coins,
  Smartphone,
  CreditCard,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Calculator,
  Clock,
} from "lucide-react";
import type { ActiveCashShiftSummary } from "@/types";
import { formatCurrency, formatDatePeru } from "@/lib/utils";
import { openCashShift, closeCashShift } from "@/lib/services/cash-shift-service";

interface CashShiftModalProps {
  isOpen: boolean;
  mode: "open" | "close";
  activeShift: ActiveCashShiftSummary | null;
  cashierName: string;
  onClose: () => void;
  onShiftUpdated: (message: string) => void | Promise<void>;
}

export function CashShiftModal({
  isOpen,
  mode,
  activeShift,
  cashierName,
  onClose,
  onShiftUpdated,
}: CashShiftModalProps) {
  const [openingCashInput, setOpeningCashInput] = useState("100.00");
  const [countedCashInput, setCountedCashInput] = useState("");
  const [notes, setNotes] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMessage(null);
    setNotes("");
    if (mode === "open") {
      setOpeningCashInput("100.00");
    } else if (activeShift) {
      setCountedCashInput(activeShift.expected_cash.toFixed(2));
    }
  }, [isOpen, mode, activeShift]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen) return null;

  const expectedCash = activeShift ? activeShift.expected_cash : 0;
  const parsedCounted = parseFloat(countedCashInput);
  const hasValidCounted = Number.isFinite(parsedCounted) && parsedCounted >= 0;
  const diffPreview = hasValidCounted
    ? Number((parsedCounted - expectedCash).toFixed(2))
    : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMessage(null);

    if (mode === "open") {
      const openingVal = parseFloat(openingCashInput);
      if (!Number.isFinite(openingVal) || openingVal < 0) {
        setErrorMessage("Ingresa un fondo inicial válido (mayor o igual a S/ 0.00).");
        return;
      }

      setIsSubmitting(true);
      try {
        const res = await openCashShift(openingVal, notes);
        if (!res.success) {
          setErrorMessage(res.error || "No se pudo abrir la caja.");
          return;
        }

        await onShiftUpdated(
          `Turno de caja abierto con fondo inicial de ${formatCurrency(openingVal)}.`
        );
        onClose();
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    // Mode === "close"
    if (!activeShift) {
      setErrorMessage("No hay un turno de caja abierto para cerrar.");
      return;
    }
    if (!hasValidCounted) {
      setErrorMessage("Ingresa el efectivo contado físicamente (mayor o igual a S/ 0.00).");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await closeCashShift(activeShift.id, parsedCounted, notes);
      if (!res.success || !res.summary) {
        setErrorMessage(res.error || "No se pudo cerrar el turno de caja.");
        return;
      }

      const diffText =
        res.summary.cashDifference === 0
          ? "Caja cuadrada exacta (S/ 0.00)"
          : res.summary.cashDifference > 0
            ? `Sobrante de ${formatCurrency(res.summary.cashDifference)}`
            : `Faltante de ${formatCurrency(Math.abs(res.summary.cashDifference))}`;

      await onShiftUpdated(`Turno cerrado correctamente. ${diffText}.`);
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cash-shift-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/60 backdrop-blur-sm select-none"
    >
      <div className="w-full max-w-lg max-h-[92dvh] bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        {/* Header B2B Light UI */}
        <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3 flex-shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center border flex-shrink-0 ${
                mode === "open"
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : "bg-amber-50 text-amber-800 border-amber-200"
              }`}
            >
              {mode === "open" ? (
                <LockOpen className="w-4 h-4" />
              ) : (
                <Lock className="w-4 h-4" />
              )}
            </div>
            <div className="min-w-0">
              <h2
                id="cash-shift-modal-title"
                className="text-sm sm:text-base font-black text-slate-900 truncate"
              >
                {mode === "open"
                  ? "Apertura de Turno de Caja"
                  : "Arqueo y Cierre de Caja"}
              </h2>
              <p className="text-xs text-slate-500 truncate">
                Responsable: <strong className="text-slate-700">{cashierName}</strong>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Cerrar modal de turno de caja"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 disabled:opacity-40 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-4 sm:p-5 space-y-4 overflow-y-auto flex-1">
          {mode === "open" ? (
            <>
              <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 text-xs text-emerald-900 leading-relaxed">
                Registra el <strong>efectivo inicial (sencillo / caja chica)</strong> con el que inicias tu turno en mostrador. Al cerrar caja calcularemos automáticamente el efectivo esperado y cualquier diferencia.
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="opening-cash-input"
                  className="text-xs font-bold text-slate-700 block"
                >
                  Fondo Inicial en Efectivo (S/) *
                </label>
                <input
                  id="opening-cash-input"
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={openingCashInput}
                  onChange={(e) => {
                    setOpeningCashInput(e.target.value);
                    setErrorMessage(null);
                  }}
                  className="w-full px-3.5 py-2.5 text-lg font-black font-mono bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-500"
                />
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {[0, 50, 100, 200, 300].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setOpeningCashInput(preset.toFixed(2))}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold font-mono border border-slate-200 transition-colors"
                    >
                      S/ {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="shift-notes-input"
                  className="text-xs font-bold text-slate-700 block"
                >
                  Observación de apertura (opcional)
                </label>
                <input
                  id="shift-notes-input"
                  type="text"
                  maxLength={300}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Ej. Turno mañana — sencillo verificado en billetes de S/ 10 y monedas"
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/25 focus:border-amber-500"
                />
              </div>
            </>
          ) : activeShift ? (
            <>
              {/* Resumen en vivo del turno */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5 text-xs">
                <div className="flex items-center justify-between text-[11px] text-slate-500 pb-2 border-b border-slate-200">
                  <span className="inline-flex items-center gap-1 font-semibold">
                    <Clock className="w-3.5 h-3.5 text-amber-600" />
                    Abierto: {formatDatePeru(activeShift.opened_at)}
                  </span>
                  <span className="font-mono font-bold text-slate-700">
                    {activeShift.orders_count}{" "}
                    {activeShift.orders_count === 1 ? "venta POS" : "ventas POS"}
                  </span>
                </div>

                <div className="flex justify-between">
                  <span className="text-slate-600">Fondo inicial de caja:</span>
                  <span className="font-mono font-bold text-slate-900">
                    {formatCurrency(activeShift.opening_cash)}
                  </span>
                </div>

                <div className="flex justify-between">
                  <span className="text-slate-600 flex items-center gap-1">
                    <Coins className="w-3.5 h-3.5 text-emerald-600" />
                    Ventas en efectivo (neto):
                  </span>
                  <span className="font-mono font-bold text-emerald-700">
                    + {formatCurrency(activeShift.sales_cash_net)}
                  </span>
                </div>

                <div className="flex justify-between pt-2 border-t border-slate-200 text-sm font-black text-slate-900">
                  <span>Efectivo esperado en gaveta:</span>
                  <span className="font-mono text-amber-700">
                    {formatCurrency(activeShift.expected_cash)}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200 text-[11px]">
                  <div className="p-2 rounded-lg bg-white border border-slate-200 flex items-center justify-between">
                    <span className="text-slate-500 flex items-center gap-1">
                      <Smartphone className="w-3 h-3 text-purple-600" />
                      Yape/Plin/Transf:
                    </span>
                    <span className="font-mono font-bold text-slate-800">
                      {formatCurrency(activeShift.sales_digital_total)}
                    </span>
                  </div>
                  <div className="p-2 rounded-lg bg-white border border-slate-200 flex items-center justify-between">
                    <span className="text-slate-500 flex items-center gap-1">
                      <CreditCard className="w-3 h-3 text-blue-600" />
                      POS Tarjeta:
                    </span>
                    <span className="font-mono font-bold text-slate-800">
                      {formatCurrency(activeShift.sales_card_total)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Input de conteo físico */}
              <div className="space-y-1.5">
                <label
                  htmlFor="counted-cash-input"
                  className="text-xs font-bold text-slate-700 flex items-center gap-1.5"
                >
                  <Calculator className="w-3.5 h-3.5 text-amber-600" />
                  <span>Efectivo Contado Físicamente en Gaveta (S/) *</span>
                </label>
                <input
                  id="counted-cash-input"
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={countedCashInput}
                  onChange={(e) => {
                    setCountedCashInput(e.target.value);
                    setErrorMessage(null);
                  }}
                  placeholder={activeShift.expected_cash.toFixed(2)}
                  className="w-full px-3.5 py-2.5 text-lg font-black font-mono bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/25 focus:border-amber-500"
                />
              </div>

              {/* Semáforo de Arqueo */}
              {hasValidCounted && (
                <div
                  className={`p-3 rounded-xl border text-xs font-bold flex items-center justify-between ${
                    diffPreview === 0
                      ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                      : diffPreview > 0
                        ? "bg-sky-50 border-sky-200 text-sky-900"
                        : "bg-rose-50 border-rose-200 text-rose-800"
                  }`}
                >
                  <span className="flex items-center gap-1.5">
                    {diffPreview === 0 ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    ) : (
                      <AlertCircle className="w-4 h-4" />
                    )}
                    <span>
                      {diffPreview === 0
                        ? "Caja Cuadrada Exacta"
                        : diffPreview > 0
                          ? "Sobrante en Gaveta"
                          : "Faltante en Gaveta"}
                    </span>
                  </span>
                  <span className="font-mono text-sm font-black">
                    {diffPreview > 0 ? "+" : ""}
                    {formatCurrency(diffPreview)}
                  </span>
                </div>
              )}

              <div className="space-y-1">
                <label
                  htmlFor="closing-notes-input"
                  className="text-xs font-bold text-slate-700 block"
                >
                  Observaciones de cierre / justificación de diferencia (opcional)
                </label>
                <input
                  id="closing-notes-input"
                  type="text"
                  maxLength={500}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Ej. Todo conforme, efectivo entregado a gerencia"
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/25 focus:border-amber-500"
                />
              </div>
            </>
          ) : (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-900">
              No se encontró un turno activo abierto.
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-600" />
              <span>{errorMessage}</span>
            </div>
          )}

          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="flex-1 py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-700 font-bold text-xs sm:text-sm border border-slate-200 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting || (mode === "close" && !activeShift)}
              className={`flex-1 py-3 sm:py-2.5 px-4 rounded-xl text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm transition-all disabled:opacity-50 ${
                mode === "open"
                  ? "bg-emerald-600 hover:bg-emerald-700"
                  : "bg-amber-600 hover:bg-amber-700"
              }`}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Procesando...</span>
                </>
              ) : mode === "open" ? (
                <>
                  <LockOpen className="w-4 h-4" />
                  <span>Abrir Turno de Caja</span>
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4" />
                  <span>Confirmar Cierre y Arqueo</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
