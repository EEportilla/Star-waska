"use client";

import { useState, useEffect } from "react";
import { Product } from "@/types";
import {
  X,
  Layers,
  PlusCircle,
  MinusCircle,
  CheckCircle2,
} from "lucide-react";

interface StockAdjustmentModalProps {
  isOpen: boolean;
  product: Product | null;
  onClose: () => void;
  onConfirm: (
    product: Product,
    movementType: "restock" | "adjustment",
    quantityDelta: number,
    notes: string
  ) => void;
}

function formatCasesBreakdown(stock: number, unitsPerCase: number): string | null {
  if (unitsPerCase <= 1 || stock <= 0) return null;
  const cases = Math.floor(stock / unitsPerCase);
  const rem = stock % unitsPerCase;
  if (cases === 0) return null;
  if (rem === 0) return `${cases} ${cases === 1 ? "caja" : "cajas"}`;
  return `${cases} ${cases === 1 ? "cj" : "cajas"} + ${rem} u.`;
}

export function StockAdjustmentModal({
  isOpen,
  product,
  onClose,
  onConfirm,
}: StockAdjustmentModalProps) {
  const [movementType, setMovementType] = useState<"restock" | "adjustment">("restock");
  const [casesQty, setCasesQty] = useState<number>(0);
  const [looseUnitsQty, setLooseUnitsQty] = useState<number>(0);
  const [notes, setNotes] = useState<string>("");
  const [adjustmentSign, setAdjustmentSign] = useState<number>(1); // +1 or -1 for adjustments

  const productId = product?.id ?? null;
  const productUnitsPerCase = Math.max(1, product?.units_per_case ?? 1);
  const supportsCases = productUnitsPerCase > 1;

  useEffect(() => {
    if (isOpen && productId) {
      const hasCases = productUnitsPerCase > 1;
      setMovementType("restock");
      setCasesQty(hasCases ? 1 : 0);
      setLooseUnitsQty(hasCases ? 0 : 10);
      setNotes("");
      setAdjustmentSign(1);
    }
  }, [isOpen, productId, productUnitsPerCase]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !product) return null;

  const currentStock = product.current_stock;
  const safeCases = supportsCases ? Math.max(0, Math.floor(casesQty || 0)) : 0;
  const safeLoose = Math.max(0, Math.floor(looseUnitsQty || 0));
  const physicalUnits = safeCases * productUnitsPerCase + safeLoose;
  const delta = movementType === "restock" ? physicalUnits : physicalUnits * adjustmentSign;
  const rawFinalStock = currentStock + delta;
  const finalStock = Math.max(0, rawFinalStock);

  const currentBreakdown = formatCasesBreakdown(currentStock, productUnitsPerCase);
  const finalBreakdown = formatCasesBreakdown(finalStock, productUnitsPerCase);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (physicalUnits <= 0) return;

    const defaultReason =
      movementType === "restock"
        ? "Ingreso por reposición de compras"
        : "Ajuste de inventario físico";
    const userNote = notes.trim();
    const casePrefix =
      safeCases > 0
        ? `[${safeCases} ${safeCases === 1 ? "caja" : "cajas"} x${productUnitsPerCase}${
            safeLoose > 0 ? ` + ${safeLoose} u.` : ""
          } = ${physicalUnits} u.]`
        : "";

    const finalNotes = casePrefix
      ? `${casePrefix} ${userNote || defaultReason}`
      : userNote || defaultReason;

    onConfirm(product, movementType, delta, finalNotes);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="stock-adjustment-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm select-none"
    >
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xl flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-800 border border-emerald-200 flex items-center justify-center flex-shrink-0">
              <Layers className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3
                id="stock-adjustment-modal-title"
                className="text-sm font-bold text-slate-900"
              >
                Movimiento de Stock &amp; Kardex
              </h3>
              <p className="text-[11px] text-slate-500 truncate max-w-[260px]">
                {product.name}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar modal de movimiento de stock"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
          {/* Movement Type Tabs */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-600 uppercase tracking-wider block">
              Tipo de Operación
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setMovementType("restock")}
                className={`py-2 px-3 rounded-lg border text-xs font-bold transition-all ${
                  movementType === "restock"
                    ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                    : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
                }`}
              >
                📥 Entrada / Compra
              </button>
              <button
                type="button"
                onClick={() => setMovementType("adjustment")}
                className={`py-2 px-3 rounded-lg border text-xs font-bold transition-all ${
                    movementType === "adjustment"
                      ? "bg-primary text-white border-primary shadow-sm"
                      : "bg-zinc-50 border-zinc-200 text-zinc-700 hover:bg-zinc-100"
                }`}
              >
                ⚖️ Ajuste de Inventario
              </button>
            </div>
          </div>

          {/* Adjustment Sign Toggle (if adjustment) */}
          {movementType === "adjustment" && (
            <div className="flex items-center gap-2 p-2 bg-slate-50 rounded-lg border border-slate-200">
              <span className="text-xs font-semibold text-slate-600">Sentido:</span>
              <button
                type="button"
                onClick={() => setAdjustmentSign(1)}
                className={`flex-1 py-1 px-2 rounded text-xs font-bold flex items-center justify-center gap-1 ${
                  adjustmentSign === 1
                    ? "bg-white shadow-sm text-emerald-700 border border-slate-200"
                    : "text-slate-500"
                }`}
              >
                <PlusCircle className="w-3.5 h-3.5" />
                <span>Incremento (+)</span>
              </button>
              <button
                type="button"
                onClick={() => setAdjustmentSign(-1)}
                className={`flex-1 py-1 px-2 rounded text-xs font-bold flex items-center justify-center gap-1 ${
                  adjustmentSign === -1
                    ? "bg-white shadow-sm text-rose-700 border border-slate-200"
                    : "text-slate-500"
                }`}
              >
                <MinusCircle className="w-3.5 h-3.5" />
                <span>Disminución (-)</span>
              </button>
            </div>
          )}

          {/* Quantity Inputs (Direct Cases + Loose Units, no confusing toggles) */}
          {supportsCases ? (
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label
                    htmlFor="stock-adjustment-cases"
                    className="text-xs font-bold text-slate-700 block"
                  >
                    Cajas (x{productUnitsPerCase} u.)
                  </label>
                  <input
                    id="stock-adjustment-cases"
                    type="number"
                    min="0"
                    value={casesQty}
                    onChange={(e) =>
                      setCasesQty(Math.max(0, parseInt(e.target.value, 10) || 0))
                    }
                    className="w-full bg-white border border-zinc-300 rounded-lg px-3 py-2 text-base font-black text-zinc-900 font-mono focus:outline-none focus:ring-2 focus:ring-zinc-900/20 focus:border-zinc-900"
                  />
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="stock-adjustment-units"
                    className="text-xs font-bold text-slate-700 block"
                  >
                    Unidades sueltas
                  </label>
                  <input
                    id="stock-adjustment-units"
                    type="number"
                    min="0"
                    value={looseUnitsQty}
                    onChange={(e) =>
                      setLooseUnitsQty(Math.max(0, parseInt(e.target.value, 10) || 0))
                    }
                    className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-base font-black text-slate-900 font-mono focus:outline-none focus:ring-2 focus:ring-zinc-900/20 focus:border-zinc-900"
                  />
                </div>
              </div>

              {physicalUnits > 0 && (
                <p className="text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5 font-mono">
                  Total: {delta >= 0 ? `+${delta}` : delta} unidades físicas
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-1.5">
              <label
                htmlFor="stock-adjustment-units"
                className="text-xs font-bold text-slate-700"
              >
                Cantidad de Unidades:
              </label>
              <input
                id="stock-adjustment-units"
                type="number"
                min="1"
                required
                value={looseUnitsQty === 0 ? "" : looseUnitsQty}
                onChange={(e) =>
                  setLooseUnitsQty(Math.max(0, parseInt(e.target.value, 10) || 0))
                }
                className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-base font-black text-slate-900 font-mono focus:outline-none focus:ring-2 focus:ring-zinc-900/20 focus:border-zinc-900"
              />
            </div>
          )}

          {/* Impact preview box */}
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-around text-center">
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-500">Stock Actual</span>
              <p className="text-base font-black text-slate-800 font-mono">{currentStock} u.</p>
              {currentBreakdown && (
                <span className="text-[10px] font-semibold text-slate-500 block">
                  {currentBreakdown}
                </span>
              )}
            </div>
            <span className="text-slate-400 font-bold text-lg">➔</span>
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-500">Movimiento</span>
              <p
                className={`text-base font-black font-mono ${
                  delta >= 0 ? "text-emerald-700" : "text-rose-700"
                }`}
              >
                {delta >= 0 ? `+${delta}` : delta} u.
              </p>
            </div>
            <span className="text-slate-400 font-bold text-lg">➔</span>
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-500">Stock Final</span>
              <p className="text-base font-black text-slate-900 font-mono">{finalStock} u.</p>
              {finalBreakdown && (
                <span className="text-[10px] font-semibold text-emerald-700 block">
                  {finalBreakdown}
                </span>
              )}
            </div>
          </div>

          {rawFinalStock < 0 && (
            <p className="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
              El descuento supera el stock actual; el saldo final se ajustará a 0 u.
            </p>
          )}

          {/* Reason / Notes */}
          <div className="space-y-1.5">
            <label
              htmlFor="stock-adjustment-notes"
              className="text-xs font-bold text-slate-700"
            >
              Motivo / Guía de Remisión / Comentario:
            </label>
            <textarea
              id="stock-adjustment-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ej: Factura Proveedor F001-2834, Conteo físico mensual..."
              className="w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-zinc-900/20 focus:border-zinc-900 resize-none"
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
              disabled={physicalUnits <= 0}
              className="flex-1 py-2 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-sm transition-all"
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
