"use client";

import { useState, useEffect } from "react";
import { SaleResult } from "@/lib/services/pos-service";
import { DEFAULT_STORE_SETTINGS, getStoreSettings } from "@/lib/services/settings-service";
import type { StoreSettings } from "@/types";
import { formatCurrency, formatDatePeru } from "@/lib/utils";
import { Printer, CheckCircle2, RotateCcw, Flame } from "lucide-react";

interface ReceiptModalProps {
  sale: SaleResult | null;
  onCloseAndReset: () => void;
}

export function ReceiptModal({ sale, onCloseAndReset }: ReceiptModalProps) {
  const [storeSettings, setStoreSettings] = useState<StoreSettings>(DEFAULT_STORE_SETTINGS);

  useEffect(() => {
    if (!sale) return;
    let isMounted = true;
    getStoreSettings().then((cfg) => {
      if (isMounted) setStoreSettings(cfg);
    });
    return () => {
      isMounted = false;
    };
  }, [sale]);

  if (!sale) return null;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
      <div className="w-full max-w-sm bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
        {/* Header Notification */}
        <div className="p-3 bg-emerald-50 border-b border-emerald-200 flex items-center gap-2 text-emerald-800">
          <CheckCircle2 className="w-5 h-5 flex-shrink-0 text-emerald-600" />
          <div className="text-xs">
            <span className="font-bold block text-emerald-900">¡Venta Registrada Exitosamente!</span>
            <span className="text-emerald-700">Stock y Kardex actualizados en tiempo real.</span>
          </div>
        </div>

        {/* Printable Ticket Area */}
        <div className="p-5 overflow-y-auto bg-white text-slate-900 font-mono text-xs">
          <div className="text-center space-y-1 pb-3 border-b border-dashed border-slate-300">
            <div className="flex items-center justify-center gap-1 font-sans font-black text-base text-slate-900 uppercase">
              <Flame className="w-4 h-4 text-amber-600 fill-amber-600" />
              <span>{storeSettings.business_name}</span>
            </div>
            <p className="text-[10px] text-slate-600 font-bold uppercase">
              {storeSettings.business_tagline}
            </p>
            {storeSettings.ruc && (
              <p className="text-[10px] text-slate-500">RUC: {storeSettings.ruc}</p>
            )}
            <p className="text-[10px] text-slate-500">
              {storeSettings.address}
              {storeSettings.city ? ` - ${storeSettings.city}` : ""}
            </p>
            {storeSettings.phone && (
              <p className="text-[10px] text-slate-500">Tel: {storeSettings.phone}</p>
            )}
          </div>

          {/* Ticket Meta */}
          <div className="py-2 border-b border-dashed border-slate-300 space-y-0.5 text-[11px]">
            <div className="flex justify-between">
              <span className="font-bold">{sale.receiptType.toUpperCase()}:</span>
              <span className="font-bold">{sale.receiptNumber}</span>
            </div>
            <div className="flex justify-between">
              <span>ORDEN:</span>
              <span>{sale.orderNumber}</span>
            </div>
            <div className="flex justify-between">
              <span>FECHA:</span>
              <span>{formatDatePeru(sale.issuedAt)}</span>
            </div>
            <div className="flex justify-between">
              <span>CAJERO:</span>
              <span className="truncate max-w-[150px]">{sale.cashierName}</span>
            </div>
            <div className="flex justify-between">
              <span>CLIENTE:</span>
              <span className="truncate max-w-[150px] font-bold">{sale.customerName}</span>
            </div>
            {sale.customerDoc && (
              <div className="flex justify-between">
                <span>DOC:</span>
                <span>{sale.customerDoc}</span>
              </div>
            )}
          </div>

          {/* Items Table */}
          <div className="py-2 border-b border-dashed border-slate-300">
            <div className="grid grid-cols-12 font-bold text-[10px] mb-1 text-slate-700">
              <span className="col-span-2">CANT</span>
              <span className="col-span-6">DESCRIPCIÓN</span>
              <span className="col-span-4 text-right">TOTAL</span>
            </div>

            <div className="space-y-1 text-[11px]">
              {sale.items.map((item, idx) => (
                <div key={idx} className="grid grid-cols-12 leading-tight">
                  <span className="col-span-2 font-bold">{item.quantity}x</span>
                  <span className="col-span-6 truncate">{item.productName}</span>
                  <span className="col-span-4 text-right font-semibold">
                    {formatCurrency(item.subtotal)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Totals & Payment Breakdown */}
          <div className="py-2 space-y-1 border-b border-dashed border-slate-300 text-[11px]">
            <div className="flex justify-between">
              <span>SUBTOTAL:</span>
              <span>{formatCurrency(sale.subtotal)}</span>
            </div>
            <div className="flex justify-between text-[10px] text-slate-600">
              <span>IGV (18% Incluido):</span>
              <span>{formatCurrency(sale.subtotal * (0.18 / 1.18))}</span>
            </div>
            <div className="flex justify-between text-sm font-black text-black pt-1">
              <span>TOTAL PAGADO:</span>
              <span>{formatCurrency(sale.total)}</span>
            </div>
            <div className="flex justify-between pt-1">
              <span>MÉTODO:</span>
              <span className="uppercase font-bold">{sale.paymentMethod}</span>
            </div>
            {sale.paymentMethod === "cash" && (
              <>
                <div className="flex justify-between">
                  <span>RECIBIDO:</span>
                  <span>{formatCurrency(sale.amountPaid)}</span>
                </div>
                <div className="flex justify-between font-bold text-emerald-800">
                  <span>VUELTO:</span>
                  <span>{formatCurrency(sale.changeGiven)}</span>
                </div>
              </>
            )}
          </div>

          {/* Footer Note */}
          <div className="text-center pt-3 text-[10px] text-slate-500 space-y-0.5">
            <p className="font-bold text-slate-800">
              ¡GRACIAS POR SU COMPRA EN {storeSettings.business_name.toUpperCase()}!
            </p>
            <p>Conserve este comprobante para cualquier reclamo.</p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="p-3 bg-slate-50 border-t border-slate-200 flex items-center gap-2">
          <button
            type="button"
            onClick={handlePrint}
            className="flex-1 py-2 px-3 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors border border-slate-200"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Imprimir Ticket</span>
          </button>

          <button
            type="button"
            onClick={onCloseAndReset}
            className="flex-1 py-2 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-sm transition-all"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Nueva Venta</span>
          </button>
        </div>
      </div>
    </div>
  );
}
