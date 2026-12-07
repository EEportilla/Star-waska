"use client";

import { ProductRotationItem } from "@/lib/services/reporting-service";
import { formatCurrency } from "@/lib/utils";
import { TrendingUp, Flame, BarChart2 } from "lucide-react";

interface ProductRotationTableProps {
  rotationItems: ProductRotationItem[];
}

export function ProductRotationTable({ rotationItems }: ProductRotationTableProps) {
  const getRotationBadge = (level: "high" | "medium" | "low") => {
    switch (level) {
      case "high":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-emerald-50 text-emerald-800 border border-emerald-200">
            <Flame className="w-3 h-3 text-emerald-600" />
            <span>Alta Rotación</span>
          </span>
        );
      case "medium":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-blue-50 text-blue-800 border border-blue-200">
            <TrendingUp className="w-3 h-3 text-blue-600" />
            <span>Media</span>
          </span>
        );
      case "low":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-slate-100 text-slate-600 border border-slate-200">
            <span>Baja</span>
          </span>
        );
    }
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-rose-100 text-rose-800 border border-rose-200 flex items-center justify-center">
            <BarChart2 className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">Ranking de Rotación de Marcas & Bebidas</h3>
            <p className="text-[11px] text-slate-500">
              Productos con mayor volumen de salida y rentabilidad en mostrador y delivery.
            </p>
          </div>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs text-slate-700">
          <thead className="bg-slate-100 text-slate-600 font-bold uppercase tracking-wider text-[10px] border-b border-slate-200">
            <tr>
              <th className="py-2.5 px-3 text-center"># Rank</th>
              <th className="py-2.5 px-4">Producto / Marca</th>
              <th className="py-2.5 px-3">Categoría</th>
              <th className="py-2.5 px-3 text-center">Unidades Vendidas</th>
              <th className="py-2.5 px-3 text-right">P. Venta</th>
              <th className="py-2.5 px-3 text-right">Ingreso Bruto</th>
              <th className="py-2.5 px-3 text-right">Ganancia Est.</th>
              <th className="py-2.5 px-4 text-center">Velocidad</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {rotationItems.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-10 px-4 text-center text-slate-500">
                  No se registraron ventas completadas en el periodo seleccionado para calcular rotación.
                </td>
              </tr>
            ) : (
              rotationItems.map((item, idx) => (
                <tr key={item.productId} className="hover:bg-slate-50 transition-colors">
                  <td className="py-2.5 px-3 text-center font-bold text-slate-500 font-mono">
                    #{idx + 1}
                  </td>
                  <td className="py-2.5 px-4 font-bold text-slate-900">
                    {item.productName}
                  </td>
                  <td className="py-2.5 px-3">
                    <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold border border-slate-200 text-[11px]">
                      {item.categoryName}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-center font-mono font-black text-slate-900 text-sm">
                    {item.unitsSold} unid.
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-slate-700">
                    {formatCurrency(item.unitPrice)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                    {formatCurrency(item.totalRevenue)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono font-black text-emerald-700">
                    {formatCurrency(item.grossProfit)}
                  </td>
                  <td className="py-2.5 px-4 text-center">
                    {getRotationBadge(item.rotationLevel)}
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
