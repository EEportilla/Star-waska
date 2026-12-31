"use client";

import { useState, useEffect } from "react";
import { PaymentMethod, ReceiptType } from "@/types";
import { formatCurrency } from "@/lib/utils";
import { 
  X, 
  Coins, 
  Smartphone, 
  CreditCard, 
  Receipt, 
  CheckCircle2, 
  QrCode,
  Loader2
} from "lucide-react";

interface PaymentModalProps {
  isOpen: boolean;
  total: number;
  customerName: string;
  customerDoc: string;
  isSubmitting?: boolean;
  submitError?: string | null;
  onClose: () => void;
  onConfirmPayment: (
    method: PaymentMethod,
    amountPaid: number,
    receiptType: ReceiptType
  ) => void | Promise<void>;
}

export function PaymentModal({
  isOpen,
  total,
  customerName,
  customerDoc,
  isSubmitting = false,
  submitError = null,
  onClose,
  onConfirmPayment,
}: PaymentModalProps) {
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [receiptType, setReceiptType] = useState<ReceiptType>("ticket");
  const [amountPaidInput, setAmountPaidInput] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string>("");

  useEffect(() => {
    if (isOpen) {
      setMethod("cash");
      setReceiptType("ticket");
      setAmountPaidInput(total.toString());
      setErrorMsg("");
    }
  }, [isOpen, total]);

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

  const numericPaid = parseFloat(amountPaidInput) || 0;
  const changeDue = Math.max(0, numericPaid - total);
  const isInsufficient = method === "cash" && numericPaid < total;

  const quickCashOptions = [
    total,
    Math.ceil(total / 10) * 10,
    20,
    50,
    100,
    200,
  ].filter((val, idx, self) => val >= total && self.indexOf(val) === idx);

  const handleQuickCash = (value: number) => {
    setAmountPaidInput(value.toFixed(2));
    setErrorMsg("");
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    if (method === "cash" && numericPaid < total) {
      setErrorMsg(`El monto ingresado (${formatCurrency(numericPaid)}) es menor al total (${formatCurrency(total)}).`);
      return;
    }

    const finalPaid = method === "cash" ? numericPaid : total;
    onConfirmPayment(method, finalPaid, receiptType);
  };

  const activeError = submitError || errorMsg;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Completar Cobro en Mostrador"
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/60 backdrop-blur-sm select-none"
    >
      <div className="w-full max-w-xl max-h-[92dvh] bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xl flex flex-col">
        {/* Header */}
        <div className="p-3.5 sm:p-4 border-b border-slate-200 flex items-center justify-between bg-slate-50 flex-shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-amber-100 text-amber-800 border border-amber-200 flex items-center justify-center flex-shrink-0">
              <Receipt className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 truncate">Completar Cobro en Mostrador</h2>
              <p className="text-xs text-slate-500 truncate">
                Cliente: <span className="text-slate-800 font-semibold">{customerName || "Mostrador"}</span>
                {customerDoc && ` • Doc: ${customerDoc}`}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Cerrar modal de cobro"
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200 disabled:opacity-40 transition-colors flex-shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Form */}
        <form onSubmit={handleSubmit} className="p-4 sm:p-5 space-y-4 sm:space-y-5 overflow-y-auto flex-1">
          {/* Total Display */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-600 uppercase tracking-wide">
              Total a Pagar:
            </span>
            <span className="text-2xl sm:text-3xl font-black text-slate-900 font-mono">
              {formatCurrency(total)}
            </span>
          </div>

          {/* Payment Method Selector */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-600 uppercase tracking-wider block">
              Método de Pago
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  setMethod("cash");
                  setAmountPaidInput(total.toString());
                }}
                className={`p-3 rounded-xl border text-center flex flex-col items-center gap-1.5 transition-all ${
                  method === "cash"
                    ? "bg-amber-500 text-white border-amber-500 font-bold shadow-sm"
                    : "bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200"
                }`}
              >
                <Coins className="w-5 h-5" />
                <span className="text-xs font-bold">Efectivo</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMethod("yape");
                  setAmountPaidInput(total.toString());
                }}
                className={`p-3 rounded-xl border text-center flex flex-col items-center gap-1.5 transition-all ${
                  method === "yape" || method === "plin"
                    ? "bg-purple-600 text-white border-purple-600 font-bold shadow-sm"
                    : "bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200"
                }`}
              >
                <Smartphone className="w-5 h-5" />
                <span className="text-xs font-bold">Yape / Plin</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMethod("card");
                  setAmountPaidInput(total.toString());
                }}
                className={`p-3 rounded-xl border text-center flex flex-col items-center gap-1.5 transition-all ${
                  method === "card"
                    ? "bg-blue-600 text-white border-blue-600 font-bold shadow-sm"
                    : "bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200"
                }`}
              >
                <CreditCard className="w-5 h-5" />
                <span className="text-xs font-bold">Tarjeta POS</span>
              </button>
            </div>
          </div>

          {/* Cash Details or Digital QR Screen */}
          {method === "cash" ? (
            <div className="space-y-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <label className="text-xs font-bold text-slate-700">
                  Monto Recibido del Cliente (S/.):
                </label>
                <input
                  type="number"
                  step="0.10"
                  min={total}
                  value={amountPaidInput}
                  onChange={(e) => {
                    setAmountPaidInput(e.target.value);
                    setErrorMsg("");
                  }}
                  className="w-full sm:w-44 bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-right text-base font-black text-slate-900 font-mono focus:outline-none focus:ring-2 focus:ring-amber-500"
                  autoFocus
                />
              </div>

              {/* Quick Cash Buttons */}
              <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-200">
                <span className="text-[11px] text-slate-500 flex items-center mr-1">Rápido:</span>
                {quickCashOptions.map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => handleQuickCash(val)}
                    className="px-2.5 py-1 rounded-md bg-white hover:bg-slate-100 border border-slate-200 text-xs font-bold text-slate-700 transition-colors shadow-sm"
                  >
                    {val === total ? "Exacto" : `S/ ${val.toFixed(2)}`}
                  </button>
                ))}
              </div>

              {/* Vuelto / Change Calculation */}
              <div className="p-3 rounded-lg bg-white border border-slate-200 flex items-center justify-between shadow-sm">
                <span className="text-xs font-bold text-slate-700">VUELTO A ENTREGAR:</span>
                <span className={`text-xl font-black font-mono ${changeDue > 0 ? "text-emerald-700" : "text-slate-500"}`}>
                  {formatCurrency(changeDue)}
                </span>
              </div>
            </div>
          ) : (
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 flex items-center gap-3">
              <div className="w-14 h-14 rounded-lg bg-white border border-purple-200 flex items-center justify-center text-purple-700 shadow-sm">
                <QrCode className="w-8 h-8" />
              </div>
              <div className="flex-1 text-xs text-slate-600 space-y-0.5">
                <p className="font-bold text-slate-900 text-sm">
                  {method === "yape" ? "Pago Digital (Yape / Plin)" : "Terminal POS IziPay / Niubiz"}
                </p>
                <p>
                  Muestra el código QR al cliente o procesa la tarjeta en el POS físico.
                </p>
                <p className="text-amber-800 font-bold">
                  Monto: {formatCurrency(total)}
                </p>
              </div>
            </div>
          )}

          {/* Receipt Type */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-600 uppercase tracking-wider block">
              Tipo de Comprobante
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(["ticket", "boleta", "factura"] as ReceiptType[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setReceiptType(t)}
                  className={`py-1.5 px-3 rounded-lg border text-xs font-bold capitalize transition-all ${
                    receiptType === t
                      ? "bg-slate-900 border-slate-900 text-white shadow-sm"
                      : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          {activeError && (
            <p
              role="alert"
              className="text-xs text-rose-700 bg-rose-50 border border-rose-200 p-2.5 rounded-lg font-medium"
            >
              {activeError}
            </p>
          )}

          {/* Action Buttons */}
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="flex-1 py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-40 disabled:cursor-not-allowed text-slate-700 font-bold text-xs sm:text-sm transition-colors border border-slate-200"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isInsufficient || isSubmitting}
              className="flex-1 py-2.5 px-3 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow-sm transition-all"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Procesando...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4 font-bold" />
                  <span>Confirmar Venta</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
