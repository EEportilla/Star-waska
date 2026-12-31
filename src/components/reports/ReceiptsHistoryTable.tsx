"use client";

import { useEffect, useState } from "react";
import { HistoricalReceipt, formatPaymentMethodLabel } from "@/lib/services/reporting-service";
import { formatCurrency, formatDatePeru } from "@/lib/utils";
import {
  Printer,
  Store,
  Truck,
  FileText,
  Ban,
  AlertTriangle,
  X,
  Loader2,
  AlertCircle,
} from "lucide-react";

interface ReceiptsHistoryTableProps {
  receipts: HistoricalReceipt[];
  canCancelPos?: boolean;
  onReprintReceipt: (receipt: HistoricalReceipt) => void;
  onCancelPosOrder?: (
    receipt: HistoricalReceipt,
    reason: string
  ) => Promise<{ success: boolean; error?: string }>;
}

export function ReceiptsHistoryTable({
  receipts,
  canCancelPos = false,
  onReprintReceipt,
  onCancelPosOrder,
}: ReceiptsHistoryTableProps) {
  const [cancelTarget, setCancelTarget] = useState<HistoricalReceipt | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [isCancelling, setIsCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  useEffect(() => {
    if (!cancelTarget) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isCancelling) {
        setCancelTarget(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [cancelTarget, isCancelling]);

  const openCancelModal = (receipt: HistoricalReceipt) => {
    setCancelTarget(receipt);
    setCancelReason("");
    setCancelError(null);
  };

  const handleConfirmCancel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelTarget || !onCancelPosOrder || isCancelling) return;

    const cleanReason = cancelReason.trim();
    if (cleanReason.length < 5) {
      setCancelError("Ingresa un motivo de anulación de al menos 5 caracteres.");
      return;
    }

    setCancelError(null);
    setIsCancelling(true);
    try {
      const res = await onCancelPosOrder(cancelTarget, cleanReason);
      if (!res.success) {
        setCancelError(res.error || "No se pudo anular la venta.");
        return;
      }
      setCancelTarget(null);
      setCancelReason("");
    } finally {
      setIsCancelling(false);
    }
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-800 border border-blue-200 flex items-center justify-center flex-shrink-0">
            <FileText className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">Historial de Comprobantes & Ventas</h3>
            <p className="text-[11px] text-slate-500">
              Registro auditado de tickets, boletas y facturas emitidas en mostrador y delivery.
            </p>
          </div>
        </div>
      </div>

      {/* Mobile Cards View (< md) */}
      <div className="md:hidden divide-y divide-slate-200">
        {receipts.length === 0 ? (
          <div className="py-10 px-4 text-center text-xs text-slate-500">
            No se encontraron comprobantes emitidos en el periodo seleccionado.
          </div>
        ) : (
          receipts.map((r) => {
            const isCancelled = r.orderStatus === "cancelled";
            const allowCancel =
              canCancelPos &&
              Boolean(onCancelPosOrder) &&
              r.orderType === "pos" &&
              !isCancelled &&
              Boolean(r.orderId);

            return (
              <div
                key={r.id}
                className={`p-4 space-y-2.5 text-xs ${isCancelled ? "bg-rose-50/40" : "bg-white"}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono font-black text-slate-900">
                        {r.receiptNumber}
                      </span>
                      <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                        {r.receiptType}
                      </span>
                      {isCancelled && (
                        <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                          Anulado
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] font-mono text-slate-500 mt-0.5">
                      {r.orderNumber} • {formatDatePeru(r.issuedAt)}
                    </p>
                  </div>
                  <span
                    className={`font-mono font-black text-sm flex-shrink-0 ${
                      isCancelled ? "text-rose-600 line-through" : "text-slate-900"
                    }`}
                  >
                    {formatCurrency(r.total)}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
                  <span className="font-semibold text-slate-800 truncate">
                    {r.customerName}
                    {r.customerDoc ? ` (${r.customerDoc})` : ""}
                  </span>
                  <span className="uppercase font-bold text-[10px] text-slate-500">
                    {formatPaymentMethodLabel(r.paymentMethod)}
                  </span>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onReprintReceipt(r)}
                    className="flex-1 py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 text-xs font-bold flex items-center justify-center gap-1.5"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Reimprimir</span>
                  </button>
                  {allowCancel && (
                    <button
                      type="button"
                      onClick={() => openCancelModal(r)}
                      className="flex-1 py-2 px-3 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold flex items-center justify-center gap-1.5"
                    >
                      <Ban className="w-3.5 h-3.5" />
                      <span>Anular POS</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Desktop Table View (>= md) */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-left text-xs text-slate-700">
          <thead className="bg-slate-100 text-slate-600 font-bold uppercase tracking-wider text-[10px] border-b border-slate-200">
            <tr>
              <th className="py-2.5 px-3"># Comprobante</th>
              <th className="py-2.5 px-3"># Orden</th>
              <th className="py-2.5 px-3">Canal</th>
              <th className="py-2.5 px-3">Tipo Doc</th>
              <th className="py-2.5 px-4">Cliente / Razón Social</th>
              <th className="py-2.5 px-3 text-right">Monto Total</th>
              <th className="py-2.5 px-3 text-center">Método</th>
              <th className="py-2.5 px-3">Fecha & Hora</th>
              <th className="py-2.5 px-3 text-center">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {receipts.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-10 px-4 text-center text-slate-500">
                  No se encontraron comprobantes emitidos en el periodo seleccionado.
                </td>
              </tr>
            ) : (
              receipts.map((r) => {
                const isCancelled = r.orderStatus === "cancelled";
                const allowCancel =
                  canCancelPos &&
                  Boolean(onCancelPosOrder) &&
                  r.orderType === "pos" &&
                  !isCancelled &&
                  Boolean(r.orderId);

                return (
                  <tr
                    key={r.id}
                    className={`transition-colors ${
                      isCancelled ? "bg-rose-50/40" : "hover:bg-slate-50"
                    }`}
                  >
                    <td className="py-2.5 px-3 font-mono font-bold text-slate-900">
                      <div className="flex items-center gap-1.5">
                        <span>{r.receiptNumber}</span>
                        {isCancelled && (
                          <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 font-sans">
                            Anulado
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-slate-500">
                      {r.orderNumber}
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold ${
                          r.orderType === "pos"
                            ? "bg-amber-50 text-amber-800 border border-amber-200"
                            : "bg-purple-50 text-purple-800 border border-purple-200"
                        }`}
                      >
                        {r.orderType === "pos" ? (
                          <>
                            <Store className="w-3 h-3" />
                            <span>Mostrador</span>
                          </>
                        ) : (
                          <>
                            <Truck className="w-3 h-3" />
                            <span>Delivery</span>
                          </>
                        )}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-bold uppercase text-[11px] text-slate-700">
                      {r.receiptType}
                    </td>
                    <td className="py-2.5 px-4 font-semibold text-slate-900">
                      {r.customerName}
                      {r.customerDoc && (
                        <span className="block text-[10px] font-mono text-slate-400 font-normal">
                          Doc: {r.customerDoc}
                        </span>
                      )}
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right font-mono font-black text-xs sm:text-sm ${
                        isCancelled ? "text-rose-600 line-through" : "text-slate-900"
                      }`}
                    >
                      {formatCurrency(r.total)}
                    </td>
                    <td className="py-2.5 px-3 text-center font-bold uppercase text-[10px] text-slate-600">
                      {formatPaymentMethodLabel(r.paymentMethod)}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                      {formatDatePeru(r.issuedAt)}
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onReprintReceipt(r)}
                          aria-label={`Reimprimir comprobante ${r.receiptNumber}`}
                          className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-slate-900 transition-colors border border-slate-200 shadow-sm"
                          title="Reimprimir Comprobante"
                        >
                          <Printer className="w-3.5 h-3.5" />
                        </button>

                        {allowCancel && (
                          <button
                            type="button"
                            onClick={() => openCancelModal(r)}
                            aria-label={`Anular venta POS ${r.orderNumber}`}
                            className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 transition-colors border border-rose-200 shadow-sm"
                            title="Anular venta POS y devolver stock"
                          >
                            <Ban className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Modal de Confirmación de Anulación POS */}
      {cancelTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="cancel-pos-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-sm"
        >
          <div className="w-full max-w-md max-h-[92dvh] bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden flex flex-col">
            <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 flex items-center justify-center flex-shrink-0">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h4
                    id="cancel-pos-modal-title"
                    className="text-sm font-black text-slate-900 truncate"
                  >
                    Anular Venta POS ({cancelTarget.orderNumber})
                  </h4>
                  <p className="text-[11px] text-slate-500 truncate">
                    Comprobante {cancelTarget.receiptNumber} • {formatCurrency(cancelTarget.total)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={isCancelling}
                onClick={() => setCancelTarget(null)}
                aria-label="Cerrar modal de anulación"
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 disabled:opacity-40"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmCancel} className="p-5 space-y-4 overflow-y-auto">
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 leading-relaxed">
                Esta acción marcará la venta como <strong>Anulada</strong>, devolverá automáticamente las unidades al <strong>stock físico</strong> y registrará la devolución en el <strong>Kardex</strong>. No se elimina ningún registro contable.
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="cancel-pos-reason"
                  className="text-xs font-bold text-slate-700 block"
                >
                  Motivo de anulación / devolución *
                </label>
                <textarea
                  id="cancel-pos-reason"
                  required
                  minLength={5}
                  maxLength={300}
                  rows={3}
                  disabled={isCancelling}
                  value={cancelReason}
                  onChange={(e) => {
                    setCancelReason(e.target.value);
                    setCancelError(null);
                  }}
                  placeholder="Ej. Error en producto cobrado en caja / cliente devolvió mercadería cerrada"
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500/25 focus:border-rose-500"
                />
              </div>

              {cancelError && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-2"
                >
                  <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-600" />
                  <span>{cancelError}</span>
                </div>
              )}

              <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  disabled={isCancelling}
                  onClick={() => setCancelTarget(null)}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-700 font-bold text-xs border border-slate-200"
                >
                  Volver
                </button>
                <button
                  type="submit"
                  disabled={isCancelling || cancelReason.trim().length < 5}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-black text-xs flex items-center justify-center gap-1.5 shadow-sm"
                >
                  {isCancelling ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Anulando y restaurando stock...</span>
                    </>
                  ) : (
                    <>
                      <Ban className="w-4 h-4" />
                      <span>Confirmar Anulación</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
