"use client";

import { useState, useEffect } from "react";
import { Product } from "@/types";
import { 
  X, 
  Layers, 
  PlusCircle, 
  MinusCircle, 
  CheckCircle2 
} from "lucide-react";

interface StockAdjustmentModalProps {
  isOpen: boolean;
  product: Product | null;
  onClose: () => void;
  onConfirm: (
    product: Product,
    movementType: 'restock' | 'adjustment',
    quantityDelta: number,
    notes: string
  ) => void;
}

export function StockAdjustmentModal({
  isOpen,
  product,
  onClose,
  onConfirm,
}: StockAdjustmentModalProps) {
  const [movementType, setMovementType] = useState<'restock' | 'adjustment'>('restock');
  const [quantity, setQuantity] = useState<number>(10);
  const [notes, setNotes] = useState<string>("");
  const [adjustmentSign, setAdjustmentSign] = useState<number>(1); // +1 or -1 for adjustments

  useEffect(() => {
    if (isOpen) {
      setMovementType('restock');
      setQuantity(10);
      setNotes('');
      setAdjustmentSign(1);
    }
  }, [isOpen]);

  if (!isOpen || !product) return null;

  const currentStock = product.current_stock;
  const delta = movementType === 'restock' ? Math.abs(quantity) : quantity * adjustmentSign;
  const finalStock = Math.max(0, currentStock + delta);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (quantity <= 0) return;
    onConfirm(
      product,
      movementType,
      delta,
      notes.trim() || (movementType === 'restock' ? 'Ingreso por reposición de compras' : 'Ajuste de inventario físico')
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in select-none">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xl flex flex-col">
        {/* Header */}
        <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-800 border border-emerald-200 flex items-center justify-center">
              <Layers className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">Movimiento de Stock & Kardex</h3>
              <p className="text-[11px] text-slate-500 truncate max-w-[260px]">
                {product.name}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {/* Movement Type Tabs */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-600 uppercase tracking-wider block">
              Tipo de Operación
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setMovementType('restock')}
                className={`py-2 px-3 rounded-lg border text-xs font-bold transition-all ${
                  movementType === 'restock'
                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                📥 Entrada / Reposición
              </button>
              <button
                type="button"
                onClick={() => setMovementType('adjustment')}
                className={`py-2 px-3 rounded-lg border text-xs font-bold transition-all ${
                  movementType === 'adjustment'
                    ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                ⚖️ Ajuste de Inventario
              </button>
            </div>
          </div>

          {/* Adjustment Sign Toggle (if adjustment) */}
          {movementType === 'adjustment' && (
            <div className="flex items-center gap-2 p-2 bg-slate-50 rounded-lg border border-slate-200">
              <span className="text-xs font-semibold text-slate-600">Sentido:</span>
              <button
                type="button"
                onClick={() => setAdjustmentSign(1)}
                className={`flex-1 py-1 px-2 rounded text-xs font-bold flex items-center justify-center gap-1 ${
                  adjustmentSign === 1 ? 'bg-white shadow-xs text-emerald-700 border border-slate-200' : 'text-slate-500'
                }`}
              >
                <PlusCircle className="w-3.5 h-3.5" />
                <span>Incremento (+)</span>
              </button>
              <button
                type="button"
                onClick={() => setAdjustmentSign(-1)}
                className={`flex-1 py-1 px-2 rounded text-xs font-bold flex items-center justify-center gap-1 ${
                  adjustmentSign === -1 ? 'bg-white shadow-xs text-rose-700 border border-slate-200' : 'text-slate-500'
                }`}
              >
                <MinusCircle className="w-3.5 h-3.5" />
                <span>Disminución (-)</span>
              </button>
            </div>
          )}

          {/* Quantity Input */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700">
              Cantidad de Unidades:
            </label>
            <input
              type="number"
              min="1"
              required
              value={quantity}
              onChange={(e) => setQuantity(parseInt(e.target.value) || 0)}
              className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-base font-black text-slate-900 font-mono focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          {/* Impact preview box */}
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-around text-center">
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-500">Stock Actual</span>
              <p className="text-base font-black text-slate-800 font-mono">{currentStock}</p>
            </div>
            <span className="text-slate-400 font-bold text-lg">➔</span>
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-500">Movimiento</span>
              <p className={`text-base font-black font-mono ${delta >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                {delta >= 0 ? `+${delta}` : delta}
              </p>
            </div>
            <span className="text-slate-400 font-bold text-lg">➔</span>
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-500">Stock Final</span>
              <p className="text-base font-black text-slate-900 font-mono">{finalStock}</p>
            </div>
          </div>

          {/* Reason / Notes */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700">
              Motivo / Guía de Remisión / Comentario:
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ej: Factura Proveedor F001-2834, Conteo físico mensual..."
              className="w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500 resize-none"
            />
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2 px-3 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-colors border border-slate-200"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="flex-1 py-2 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-xs transition-all"
            >
              <CheckCircle2 className="w-4 h-4 font-bold" />
              <span>Guardar en Kardex</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
