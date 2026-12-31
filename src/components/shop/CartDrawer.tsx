"use client";

import { CartItem } from "@/types";
import { formatCurrency } from "@/lib/utils";
import {
  calculateCartTotals,
  calculateCartItemLineTotal,
  UNITS_PER_CASE,
} from "@/lib/pricing";
import { 
  X, 
  Trash2, 
  Plus, 
  Minus, 
  ShoppingCart, 
  ArrowRight, 
  Truck, 
  Building2, 
  Package, 
  ShieldCheck 
} from "lucide-react";
import { ProductImage } from "@/components/ui/ProductImage";

interface CartDrawerProps {
  isOpen: boolean;
  items: CartItem[];
  deliveryFee: number;
  onClose: () => void;
  onUpdateQuantity: (productId: string, unitType: 'unit' | 'case', delta: number) => void;
  onRemoveItem: (productId: string, unitType: 'unit' | 'case') => void;
  onProceedToCheckout: () => void;
}

export function CartDrawer({
  isOpen,
  items,
  deliveryFee,
  onClose,
  onUpdateQuantity,
  onRemoveItem,
  onProceedToCheckout,
}: CartDrawerProps) {
  if (!isOpen) return null;

  // Calculate items and subtotals respecting unified B2B pricing rules (synced with PostgreSQL)
  const { subtotal, totalCases, totalUnits, total } = calculateCartTotals(items, deliveryFee);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pedido Mayorista B2B"
      className="fixed inset-0 z-50 overflow-hidden select-none"
    >
      {/* Backdrop */}
      <div 
        className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm transition-opacity animate-in fade-in"
        onClick={onClose}
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-0 sm:pl-10">
        <div className="w-screen max-w-md bg-white border-l border-slate-200 shadow-2xl flex flex-col justify-between">
          {/* Header */}
          <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-800 border border-amber-200 flex items-center justify-center">
                <Building2 className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Pedido Mayorista B2B</h3>
                <p className="text-[11px] text-slate-500">
                  {totalCases > 0 ? `${totalCases} cajas` : ""}{totalCases > 0 && totalUnits > 0 ? " + " : ""}{totalUnits > 0 ? `${totalUnits} unid.` : ""}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar carrito"
              className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Items List */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {items.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-400">
                <div className="w-16 h-16 rounded-2xl bg-slate-100 flex items-center justify-center mb-3 text-slate-400">
                  <ShoppingCart className="w-8 h-8" />
                </div>
                <h4 className="font-bold text-slate-700 text-sm">Tu orden B2B está vacía</h4>
                <p className="text-xs text-slate-500 mt-1 max-w-xs">
                  Agrega cajas cerradas o unidades individuales desde el catálogo o matriz rápida.
                </p>
              </div>
            ) : (
              items.map((item, idx) => {
                const isCase = item.unit_type === 'case';
                const { effectiveLinePrice: unitPrice, lineSubtotal: lineTotal } =
                  calculateCartItemLineTotal(item);

                return (
                  <div
                    key={`${item.product.id}-${item.unit_type || 'unit'}-${idx}`}
                    className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-3"
                  >
                    {/* Thumbnail */}
                    <div className="relative w-12 h-12 rounded-lg bg-white border border-slate-200 overflow-hidden flex-shrink-0">
                      <ProductImage
                        src={item.product.image_url}
                        alt={item.product.name}
                        sizes="48px"
                        className="object-cover"
                      />
                    </div>

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className={`text-[10px] font-extrabold uppercase px-1.5 py-0.5 rounded ${
                          isCase ? "bg-amber-100 text-amber-900 border border-amber-200" : "bg-slate-200 text-slate-700"
                        }`}>
                          {isCase ? `Caja x ${UNITS_PER_CASE}` : "Unidad"}
                        </span>
                      </div>

                      <h4 className="text-xs font-bold text-slate-900 truncate mt-0.5">
                        {item.product.name}
                      </h4>

                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="text-[11px] text-slate-500 font-mono">
                          {formatCurrency(unitPrice)} c/u
                        </span>
                        <span className="text-[10px] text-slate-300">•</span>
                        <span className="text-xs font-black text-slate-900 font-mono">
                          {formatCurrency(lineTotal)}
                        </span>
                      </div>
                    </div>

                    {/* Controls */}
                    <div className="flex items-center gap-1 bg-white p-1 rounded-lg border border-slate-200 shadow-sm">
                      <button
                        type="button"
                        aria-label={`Disminuir cantidad de ${item.product.name}`}
                        onClick={() => onUpdateQuantity(item.product.id, item.unit_type || 'unit', -1)}
                        className="w-8 h-8 sm:w-6 sm:h-6 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center transition-colors"
                      >
                        <Minus className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                      </button>
                      <span className="w-6 text-center text-xs font-bold text-slate-900 font-mono">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        aria-label={`Aumentar cantidad de ${item.product.name}`}
                        onClick={() => onUpdateQuantity(item.product.id, item.unit_type || 'unit', 1)}
                        className="w-8 h-8 sm:w-6 sm:h-6 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                      </button>
                    </div>

                    {/* Delete */}
                    <button
                      type="button"
                      onClick={() => onRemoveItem(item.product.id, item.unit_type || 'unit')}
                      aria-label={`Quitar ${item.product.name}`}
                      className="text-slate-400 hover:text-rose-600 p-2 sm:p-1.5 rounded-lg hover:bg-rose-50 transition-colors"
                      title="Quitar"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })
            )}
          </div>

          {/* Footer Summary & Checkout */}
          {items.length > 0 && (
            <div className="p-4 bg-slate-50 border-t border-slate-200 space-y-3">
              <div className="space-y-1.5 text-xs text-slate-600">
                <div className="flex justify-between">
                  <span>Subtotal productos:</span>
                  <span className="font-semibold text-slate-900 font-mono">{formatCurrency(subtotal)}</span>
                </div>
                <div className="flex justify-between items-center text-slate-600">
                  <span className="flex items-center gap-1">
                    <Truck className="w-3.5 h-3.5 text-slate-500" />
                    <span>Envío / Flete Local:</span>
                  </span>
                  <span className="font-semibold text-slate-900 font-mono">{formatCurrency(deliveryFee)}</span>
                </div>
                <div className="flex justify-between text-base font-black text-slate-900 pt-2 border-t border-slate-200">
                  <span>TOTAL B2B:</span>
                  <span className="text-xl text-amber-700 font-mono">
                    {formatCurrency(total)}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={onProceedToCheckout}
                className="w-full py-3.5 px-4 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-black text-sm flex items-center justify-center gap-2 shadow-sm transition-all"
              >
                <span>Generar Orden de Compra B2B</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500 pt-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                <span>Factura con RUC 20 y crédito fiscal garantizado</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
