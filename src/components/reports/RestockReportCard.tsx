"use client";

import { RestockSuggestionItem } from "@/lib/services/reporting-service";
import { formatCurrency } from "@/lib/utils";
import { AlertTriangle, Boxes, ShoppingCart } from "lucide-react";

interface RestockReportCardProps {
  suggestions: RestockSuggestionItem[];
  onGeneratePurchaseOrder: () => void;
}

export function RestockReportCard({
  suggestions,
  onGeneratePurchaseOrder,
}: RestockReportCardProps) {
  const totalSuggestedInvestment = suggestions.reduce(
    (acc, s) => acc + s.estimatedInvestment,
    0
  );

  const getUrgencyBadge = (urgency: "critical" | "warning" | "optimal") => {
    switch (urgency) {
      case "critical":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-rose-50 text-rose-700 border border-rose-200 animate-pulse">
            <AlertTriangle className="w-3 h-3" />
            <span>Crítico / Agotado</span>
          </span>
        );
      case "warning":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-amber-50 text-amber-800 border border-amber-300">
            <span>Reposición Inmediata</span>
          </span>
        );
      case "optimal":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-50 text-emerald-800 border border-emerald-200">
            <span>Preventivo</span>
          </span>
        );
    }
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden space-y-4">
      {/* Header */}
      <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-800 border border-amber-200 flex items-center justify-center">
            <Boxes className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Reporte de Compras & Reposición Requerida
            </h3>
            <p className="text-[11px] text-slate-500">
              Cálculo automático de pedidos a proveedores basado en stock mínimo de almacén.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right">
            <span className="text-[10px] uppercase font-bold text-slate-400 block">
              Inversión Estimada en Compras
            </span>
            <span className="text-base font-black text-slate-900 font-mono">
              {formatCurrency(totalSuggestedInvestment)}
            </span>
          </div>

          <button
            type="button"
            onClick={onGeneratePurchaseOrder}
            className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 transition-colors shadow-sm"
          >
            <ShoppingCart className="w-4 h-4" />
            <span>Generar Orden de Compra</span>
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto px-4 pb-4">
        <table className="w-full text-left text-xs text-slate-700">
          <thead className="bg-slate-100 text-slate-600 font-bold uppercase tracking-wider text-[10px] border-b border-slate-200">
            <tr>
              <th className="py-2.5 px-3">Producto / Presentación</th>
              <th className="py-2.5 px-3">Categoría</th>
              <th className="py-2.5 px-3 text-center">Stock Físico</th>
              <th className="py-2.5 px-3 text-center">Umbral Mín.</th>
              <th className="py-2.5 px-3 text-center">Déficit</th>
              <th className="py-2.5 px-3 text-center">Compra Sugerida</th>
              <th className="py-2.5 px-3 text-right">Costo Unit.</th>
              <th className="py-2.5 px-3 text-right">Presupuesto</th>
              <th className="py-2.5 px-3 text-center">Urgencia</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {suggestions.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-10 px-4 text-center text-emerald-700 font-semibold">
                  Todos los productos activos tienen stock saludable por encima del umbral mínimo.
                </td>
              </tr>
            ) : (
              suggestions.map((s) => (
                <tr key={s.productId} className="hover:bg-slate-50 transition-colors">
                  <td className="py-2.5 px-3 font-bold text-slate-900">{s.productName}</td>
                  <td className="py-2.5 px-3">
                    <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold border border-slate-200 text-[11px]">
                      {s.categoryName}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-center font-mono font-bold text-slate-800">
                    {s.currentStock}
                  </td>
                  <td className="py-2.5 px-3 text-center font-mono text-slate-500">
                    {s.minStockAlert}
                  </td>
                  <td className="py-2.5 px-3 text-center font-mono font-black text-rose-700">
                    {s.deficit > 0 ? `-${s.deficit}` : "0"}
                  </td>
                  <td className="py-2.5 px-3 text-center font-mono font-extrabold text-blue-700 bg-blue-50/50">
                    +{s.suggestedBuyQty} unid.
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-slate-600">
                    {formatCurrency(s.unitCost)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                    {formatCurrency(s.estimatedInvestment)}
                  </td>
                  <td className="py-2.5 px-3 text-center">
                    {getUrgencyBadge(s.urgency)}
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
