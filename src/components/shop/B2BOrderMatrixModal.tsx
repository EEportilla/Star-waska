"use client";

import { useState } from "react";
import { Product, Category, CartItem } from "@/types";
import { formatCurrency } from "@/lib/utils";
import { 
  X, 
  Table, 
  Plus, 
  ShoppingCart, 
  Building2, 
  CheckCircle2, 
  Sparkles,
  Layers
} from "lucide-react";

interface B2BOrderMatrixModalProps {
  isOpen: boolean;
  products: Product[];
  categories: Category[];
  onClose: () => void;
  onAddBulkToCart: (bulkItems: CartItem[]) => void;
}

export function B2BOrderMatrixModal({
  isOpen,
  products,
  categories,
  onClose,
  onAddBulkToCart,
}: B2BOrderMatrixModalProps) {
  const [quantities, setQuantities] = useState<Record<string, { units: number; cases: number }>>({});
  const [selectedCat, setSelectedCat] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleUnitChange = (productId: string, val: number) => {
    setQuantities((prev) => ({
      ...prev,
      [productId]: {
        units: Math.max(0, val),
        cases: prev[productId]?.cases || 0,
      },
    }));
  };

  const handleCaseChange = (productId: string, val: number) => {
    setQuantities((prev) => ({
      ...prev,
      [productId]: {
        units: prev[productId]?.units || 0,
        cases: Math.max(0, val),
      },
    }));
  };

  const filtered = selectedCat
    ? products.filter((p) => p.category_id === selectedCat)
    : products;

  // Calculate bulk summary
  let totalCasesCount = 0;
  let totalUnitsCount = 0;
  let bulkTotalAmount = 0;

  const bulkItemsToAdd: CartItem[] = [];

  Object.entries(quantities).forEach(([prodId, qty]) => {
    const prod = products.find((p) => p.id === prodId);
    if (!prod) return;

    if (qty.cases > 0 && prod.case_price) {
      totalCasesCount += qty.cases;
      const casePrice = qty.cases >= 3 && prod.tier_price_3_plus ? prod.tier_price_3_plus : prod.case_price;
      bulkTotalAmount += casePrice * qty.cases;
      bulkItemsToAdd.push({
        product: prod,
        quantity: qty.cases,
        unit_type: 'case',
      });
    }

    if (qty.units > 0) {
      totalUnitsCount += qty.units;
      bulkTotalAmount += prod.price * qty.units;
      bulkItemsToAdd.push({
        product: prod,
        quantity: qty.units,
        unit_type: 'unit',
      });
    }
  });

  const handleApplyBulk = () => {
    if (bulkItemsToAdd.length === 0) return;
    onAddBulkToCart(bulkItemsToAdd);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in select-none">
      <div className="w-full max-w-5xl bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xl flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-800 border border-amber-200 flex items-center justify-center">
              <Table className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm sm:text-base font-black text-slate-900">
                  Matriz de Pedido Mayorista B2B (Cajas & Fardos)
                </h2>
                <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
                  Venta por Volumen
                </span>
              </div>
              <p className="text-[11px] text-slate-500">
                Selecciona cantidades masivas por cajas o unidades sueltas con precios de distribuidor.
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

        {/* Filter Toolbar */}
        <div className="p-3 border-b border-slate-200 bg-white flex items-center justify-between gap-2 overflow-x-auto scrollbar-none text-xs">
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setSelectedCat(null)}
              className={`px-3 py-1 rounded-lg font-bold border transition-all ${
                selectedCat === null
                  ? "bg-slate-900 text-white border-slate-900 shadow-2xs"
                  : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
              }`}
            >
              Todos ({products.length})
            </button>
            {categories.map((c) => (
              <button
                key={c.id}
                onClick={() => setSelectedCat(c.id)}
                className={`px-3 py-1 rounded-lg font-bold border whitespace-nowrap transition-all ${
                  selectedCat === c.id
                    ? "bg-slate-900 text-white border-slate-900 shadow-2xs"
                    : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>

          <div className="text-[11px] text-emerald-800 font-bold bg-emerald-50 px-2.5 py-1 rounded border border-emerald-200 flex items-center gap-1 flex-shrink-0">
            <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
            <span>Descuento especial por compras de 3+ cajas</span>
          </div>
        </div>

        {/* Bulk Matrix Table */}
        <div className="flex-1 overflow-y-auto p-4">
          <table className="w-full text-left text-xs text-slate-700">
            <thead className="bg-slate-100 text-slate-600 font-bold uppercase tracking-wider text-[10px] border-b border-slate-200 sticky top-0">
              <tr>
                <th className="py-2.5 px-3">Producto / Presentación</th>
                <th className="py-2.5 px-3 text-right">P. Unitario</th>
                <th className="py-2.5 px-3 text-right">P. Caja x Lote</th>
                <th className="py-2.5 px-3 text-right">3+ Cajas (-5%)</th>
                <th className="py-2.5 px-3 text-center">Stock Disp.</th>
                <th className="py-2.5 px-3 text-center bg-amber-50/60 text-amber-900">Cant. Cajas</th>
                <th className="py-2.5 px-3 text-center bg-slate-50">Cant. Unid.</th>
                <th className="py-2.5 px-3 text-right">Subtotal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filtered.map((p) => {
                const q = quantities[p.id] || { units: 0, cases: 0 };
                const casePrice = q.cases >= 3 && p.tier_price_3_plus ? p.tier_price_3_plus : (p.case_price || p.price * 12);
                const lineSubtotal = (q.cases * casePrice) + (q.units * p.price);

                return (
                  <tr key={p.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-2.5 px-3">
                      <span className="font-bold text-slate-900 block">{p.name}</span>
                      <span className="text-[10px] text-slate-400 font-mono">
                        Caja x {p.units_per_case || 12} unid. • {p.barcode}
                      </span>
                    </td>

                    <td className="py-2.5 px-3 text-right font-mono text-slate-700">
                      {formatCurrency(p.price)}
                    </td>

                    <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                      {p.case_price ? formatCurrency(p.case_price) : "—"}
                    </td>

                    <td className="py-2.5 px-3 text-right font-mono font-black text-emerald-700">
                      {p.tier_price_3_plus ? formatCurrency(p.tier_price_3_plus) : "—"}
                    </td>

                    <td className="py-2.5 px-3 text-center font-mono font-semibold text-slate-600">
                      {p.current_stock}
                    </td>

                    {/* Case Input */}
                    <td className="py-2.5 px-3 text-center bg-amber-50/40">
                      <input
                        type="number"
                        min="0"
                        value={q.cases || ""}
                        placeholder="0"
                        onChange={(e) => handleCaseChange(p.id, parseInt(e.target.value) || 0)}
                        className="w-16 text-center bg-white border border-amber-300 rounded-md py-1 text-xs font-black font-mono text-slate-900 focus:outline-none focus:ring-1 focus:ring-amber-500"
                      />
                    </td>

                    {/* Unit Input */}
                    <td className="py-2.5 px-3 text-center bg-slate-50/50">
                      <input
                        type="number"
                        min="0"
                        value={q.units || ""}
                        placeholder="0"
                        onChange={(e) => handleUnitChange(p.id, parseInt(e.target.value) || 0)}
                        className="w-16 text-center bg-white border border-slate-300 rounded-md py-1 text-xs font-bold font-mono text-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-500"
                      />
                    </td>

                    <td className="py-2.5 px-3 text-right font-mono font-black text-slate-900">
                      {formatCurrency(lineSubtotal)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Footer Summary & Add to Cart */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-6 text-xs text-slate-600">
            <div>
              <span className="text-[10px] text-slate-400 uppercase font-semibold block">Total Cajas:</span>
              <span className="text-base font-black text-slate-900 font-mono">{totalCasesCount} cajas</span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 uppercase font-semibold block">Total Unidades:</span>
              <span className="text-base font-bold text-slate-800 font-mono">{totalUnitsCount} unid.</span>
            </div>
            <div className="pl-4 border-l border-slate-200">
              <span className="text-[10px] text-slate-400 uppercase font-semibold block">Monto Total Mayorista:</span>
              <span className="text-xl font-black text-amber-700 font-mono">{formatCurrency(bulkTotalAmount)}</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="py-2 px-4 rounded-xl bg-white hover:bg-slate-100 text-slate-700 font-bold text-xs border border-slate-200 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={bulkItemsToAdd.length === 0}
              onClick={handleApplyBulk}
              className="py-2.5 px-5 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-black text-xs sm:text-sm flex items-center gap-2 shadow-xs transition-all"
            >
              <ShoppingCart className="w-4 h-4 font-bold" />
              <span>Añadir {bulkItemsToAdd.length} productos al Pedido B2B</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
