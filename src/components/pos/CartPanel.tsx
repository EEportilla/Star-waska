"use client";

import { CartItem } from "@/types";
import { formatCurrency } from "@/lib/utils";
import { 
  Trash2, 
  Plus, 
  Minus, 
  ShoppingCart, 
  User, 
  FileText, 
  CreditCard,
  X,
} from "lucide-react";

interface CartPanelProps {
  items: CartItem[];
  customerName: string;
  customerDoc: string;
  onUpdateCustomerName: (name: string) => void;
  onUpdateCustomerDoc: (doc: string) => void;
  onUpdateQuantity: (productId: string, delta: number) => void;
  onRemoveItem: (productId: string) => void;
  onClearCart: () => void;
  onOpenPaymentModal: () => void;
  onCloseMobile?: () => void;
}

export function CartPanel({
  items,
  customerName,
  customerDoc,
  onUpdateCustomerName,
  onUpdateCustomerDoc,
  onUpdateQuantity,
  onRemoveItem,
  onClearCart,
  onOpenPaymentModal,
  onCloseMobile,
}: CartPanelProps) {
  const subtotal = items.reduce((acc, item) => acc + item.product.price * item.quantity, 0);
  const totalItemsCount = items.reduce((acc, item) => acc + item.quantity, 0);
  const total = subtotal;

  return (
    <aside className="w-full lg:w-96 bg-white border-l border-slate-200 flex flex-col justify-between h-full select-none shadow-sm">
      {/* Header of the Cart */}
      <div className="p-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50/70">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-md bg-amber-100 text-amber-800 border border-amber-200 flex items-center justify-center">
            <ShoppingCart className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-bold text-slate-900 text-xs sm:text-sm">Orden de Mostrador</h3>
            <span className="text-[11px] text-slate-500 font-medium">
              {totalItemsCount} {totalItemsCount === 1 ? "artículo" : "artículos"}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {items.length > 0 && (
            <button
              type="button"
              onClick={onClearCart}
              className="text-xs text-rose-700 hover:text-rose-800 flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-colors font-semibold"
              title="Vaciar Orden"
            >
              <Trash2 className="w-3 h-3" />
              <span>Vaciar</span>
            </button>
          )}
          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Cerrar orden de mostrador"
              className="lg:hidden p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      {/* Customer Quick Data */}
      <div className="p-3 bg-white border-b border-slate-200 space-y-2">
        <div className="flex items-center gap-2">
          <User className="w-3.5 h-3.5 text-slate-400" />
          <input
            type="text"
            value={customerName}
            onChange={(e) => onUpdateCustomerName(e.target.value)}
            placeholder="Cliente: Mostrador (opcional)"
            className="flex-1 bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:ring-1 focus:ring-amber-500"
          />
        </div>
        <div className="flex items-center gap-2">
          <FileText className="w-3.5 h-3.5 text-slate-400" />
          <input
            type="text"
            value={customerDoc}
            onChange={(e) => onUpdateCustomerDoc(e.target.value)}
            placeholder="DNI / RUC (opcional)"
            className="flex-1 bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:ring-1 focus:ring-amber-500 font-mono"
          />
        </div>
      </div>

      {/* Cart Items List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {items.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-400">
            <div className="w-12 h-12 rounded-xl bg-slate-100 flex items-center justify-center mb-2 text-slate-400">
              <ShoppingCart className="w-6 h-6" />
            </div>
            <p className="text-xs font-bold text-slate-600">Orden Vacía</p>
            <p className="text-[11px] text-slate-400 mt-1 max-w-[200px]">
              Selecciona productos del catálogo para agregarlos al comprobante.
            </p>
          </div>
        ) : (
          items.map((item) => (
            <div
              key={item.product.id}
              className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between gap-2.5 group hover:border-slate-300 transition-colors"
            >
              {/* Product Info */}
              <div className="flex-1 min-w-0">
                <h4 className="text-xs font-bold text-slate-900 truncate">
                  {item.product.name}
                </h4>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="text-[11px] text-slate-500">
                    {formatCurrency(item.product.price)} c/u
                  </span>
                  <span className="text-[10px] text-slate-300">•</span>
                  <span className="text-xs font-bold text-slate-900 font-mono">
                    {formatCurrency(item.product.price * item.quantity)}
                  </span>
                </div>
              </div>

              {/* Counter Buttons */}
              <div className="flex items-center gap-1 bg-white p-1 rounded-lg border border-slate-200 shadow-sm">
                <button
                  type="button"
                  aria-label={`Disminuir cantidad de ${item.product.name}`}
                  onClick={() => onUpdateQuantity(item.product.id, -1)}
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
                  disabled={item.quantity >= item.product.current_stock}
                  onClick={() => onUpdateQuantity(item.product.id, 1)}
                  className="w-8 h-8 sm:w-6 sm:h-6 rounded-md bg-slate-100 hover:bg-slate-200 disabled:opacity-30 text-slate-700 flex items-center justify-center transition-colors"
                >
                  <Plus className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                </button>
              </div>

              {/* Delete Button */}
              <button
                type="button"
                onClick={() => onRemoveItem(item.product.id)}
                aria-label={`Quitar ${item.product.name}`}
                className="text-slate-400 hover:text-rose-600 p-2 sm:p-1.5 rounded-lg hover:bg-rose-50 transition-colors"
                title="Quitar producto"
              >
                <Trash2 className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
              </button>
            </div>
          ))
        )}
      </div>

      {/* Cart Summary & Checkout Button */}
      <div className="p-4 bg-slate-50 border-t border-slate-200 space-y-3">
        <div className="space-y-1.5 text-xs text-slate-600">
          <div className="flex items-center justify-between">
            <span>Subtotal:</span>
            <span className="font-semibold text-slate-900 font-mono">{formatCurrency(subtotal)}</span>
          </div>
          <div className="flex items-center justify-between text-slate-500">
            <span>IGV (18% incluido):</span>
            <span className="font-mono">{formatCurrency(subtotal * (0.18 / 1.18))}</span>
          </div>
          <div className="flex items-center justify-between text-base font-black text-slate-900 pt-2 border-t border-slate-200">
            <span>TOTAL A COBRAR:</span>
            <span className="text-xl text-amber-700 font-mono">
              {formatCurrency(total)}
            </span>
          </div>
        </div>

        <button
          type="button"
          disabled={items.length === 0}
          onClick={onOpenPaymentModal}
          className="w-full py-3 px-4 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-black text-sm flex items-center justify-center gap-2 shadow-sm transition-all"
        >
          <CreditCard className="w-4 h-4 font-bold" />
          <span>Cobrar {formatCurrency(total)}</span>
        </button>
      </div>
    </aside>
  );
}
