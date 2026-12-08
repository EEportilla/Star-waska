"use client";

import { HistoricalReceipt, formatPaymentMethodLabel } from "@/lib/services/reporting-service";
import { formatCurrency, formatDatePeru } from "@/lib/utils";
import { Printer, Store, Truck, FileText } from "lucide-react";

interface ReceiptsHistoryTableProps {
  receipts: HistoricalReceipt[];
  onReprintReceipt: (receipt: HistoricalReceipt) => void;
}

export function ReceiptsHistoryTable({
  receipts,
  onReprintReceipt,
}: ReceiptsHistoryTableProps) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-800 border border-blue-200 flex items-center justify-center">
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

      <div className="overflow-x-auto">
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
              <th className="py-2.5 px-3 text-center">Acción</th>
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
              receipts.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50 transition-colors">
                  <td className="py-2.5 px-3 font-mono font-bold text-slate-900">
                    {r.receiptNumber}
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
                  <td className="py-2.5 px-3 text-right font-mono font-black text-slate-900 text-xs sm:text-sm">
                    {formatCurrency(r.total)}
                  </td>
                  <td className="py-2.5 px-3 text-center font-bold uppercase text-[10px] text-slate-600">
                    {formatPaymentMethodLabel(r.paymentMethod)}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                    {formatDatePeru(r.issuedAt)}
                  </td>
                  <td className="py-2.5 px-3 text-center">
                    <button
                      type="button"
                      onClick={() => onReprintReceipt(r)}
                      className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-slate-900 transition-colors border border-slate-200 shadow-sm"
                      title="Reimprimir Comprobante"
                    >
                      <Printer className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
