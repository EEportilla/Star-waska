"use client";

import { ProductRotationItem } from "@/lib/services/reporting-service";
import { roundMoney } from "@/lib/pricing";
import { formatCurrency } from "@/lib/utils";
import { TrendingUp, Flame, BarChart2, DollarSign, Wallet, Percent } from "lucide-react";

interface ProductRotationTableProps {
  rotationItems: ProductRotationItem[];
}

export function ProductRotationTable({ rotationItems }: ProductRotationTableProps) {
  const rawTotals = rotationItems.reduce(
    (acc, item) => {
      acc.revenue += item.totalRevenue;
      acc.cost += item.totalCost;
      acc.profit += item.grossProfit;
      acc.units += item.unitsSold;
      return acc;
    },
    { revenue: 0, cost: 0, profit: 0, units: 0 }
  );

  const totals = {
    revenue: roundMoney(rawTotals.revenue),
    cost: roundMoney(rawTotals.cost),
    profit: roundMoney(rawTotals.profit),
    units: rawTotals.units,
  };

  const avgMarginPercent =
    totals.revenue > 0 ? Math.round((totals.profit / totals.revenue) * 1000) / 10 : 0;

  const getRotationBadge = (level: "high" | "medium" | "low") => {
    switch (level) {
      case "high":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-black uppercase bg-emerald-50 text-emerald-800 border border-emerald-200 whitespace-nowrap">
            <Flame className="w-3.5 h-3.5 text-emerald-600" />
            <span>Alta</span>
          </span>
        );
      case "medium":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold uppercase bg-blue-50 text-blue-800 border border-blue-200 whitespace-nowrap">
            <TrendingUp className="w-3.5 h-3.5 text-blue-600" />
            <span>Media</span>
          </span>
        );
      case "low":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold uppercase bg-slate-100 text-slate-600 border border-slate-200 whitespace-nowrap">
            <span>Baja</span>
          </span>
        );
    }
  };

  const getMarginBadge = (margin: number) => {
    if (margin >= 25) {
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-md font-mono font-bold text-xs bg-emerald-50 text-emerald-800 border border-emerald-200 whitespace-nowrap">
          {margin.toFixed(1)}%
        </span>
      );
    }
    if (margin >= 15) {
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-md font-mono font-bold text-xs bg-amber-50 text-amber-800 border border-amber-200 whitespace-nowrap">
          {margin.toFixed(1)}%
        </span>
      );
    }
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-md font-mono font-bold text-xs bg-rose-50 text-rose-700 border border-rose-200 whitespace-nowrap">
        {margin.toFixed(1)}%
      </span>
    );
  };

  return (
    <div className="space-y-4">
      {/* KPIs Consolidados de Rentabilidad del Periodo */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center flex-shrink-0">
            <DollarSign className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-bold uppercase text-slate-500 block truncate">
              Ingreso Bruto ({totals.units} unid.)
            </span>
            <span className="text-2xl font-black text-slate-900 font-mono tabular-nums block truncate">
              {formatCurrency(totals.revenue)}
            </span>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 flex items-center justify-center flex-shrink-0">
            <Wallet className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-bold uppercase text-slate-500 block truncate">
              Costo de Mercadería
            </span>
            <span className="text-2xl font-black text-slate-800 font-mono tabular-nums block truncate">
              {formatCurrency(totals.cost)}
            </span>
          </div>
        </div>

        <div
          className={`bg-white p-5 rounded-2xl border shadow-sm flex items-center gap-3.5 ${
            totals.profit >= 0 ? "border-emerald-200" : "border-rose-200"
          }`}
        >
          <div
            className={`w-11 h-11 rounded-xl border flex items-center justify-center flex-shrink-0 ${
              totals.profit >= 0
                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                : "bg-rose-50 text-rose-700 border-rose-200"
            }`}
          >
            <Percent className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <span
              className={`text-xs font-bold uppercase block truncate ${
                totals.profit >= 0 ? "text-emerald-800" : "text-rose-800"
              }`}
            >
              Ganancia Bruta · Margen {avgMarginPercent.toFixed(1)}%
            </span>
            <span
              className={`text-2xl font-black font-mono tabular-nums block truncate ${
                totals.profit >= 0 ? "text-emerald-700" : "text-rose-700"
              }`}
            >
              {formatCurrency(totals.profit)}
            </span>
          </div>
        </div>
      </div>

      {/* Tabla de Ranking y Rentabilidad por Producto */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-rose-100 text-rose-800 border border-rose-200 flex items-center justify-center">
              <BarChart2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Ranking de Rotación & Rentabilidad por Producto
              </h3>
              <p className="text-sm text-slate-500">
                Volumen de salida, costo de mercadería, ganancia bruta y margen porcentual real.
              </p>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-700">
            <thead className="bg-slate-100 text-slate-600 font-bold uppercase tracking-wider text-xs border-b border-slate-200">
              <tr>
                <th className="py-3 px-3 text-center">#</th>
                <th className="py-3 px-4">Producto / Marca</th>
                <th className="py-3 px-3">Categoría</th>
                <th className="py-3 px-3 text-center">Vendidas</th>
                <th className="py-3 px-3 text-right">Ingreso Bruto</th>
                <th className="py-3 px-3 text-right">Costo Total</th>
                <th className="py-3 px-3 text-right">Ganancia</th>
                <th className="py-3 px-3 text-center">Margen %</th>
                <th className="py-3 px-3 text-center">Velocidad</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {rotationItems.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 px-4 text-center text-sm text-slate-500">
                    No se registraron ventas completadas en el periodo seleccionado para calcular rotación y rentabilidad.
                  </td>
                </tr>
              ) : (
                rotationItems.map((item, idx) => (
                  <tr key={item.productId} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3 px-3 text-center font-bold text-slate-500 font-mono whitespace-nowrap">
                      #{idx + 1}
                    </td>
                    <td className="py-3 px-4 min-w-[200px]">
                      <span className="font-bold text-slate-900 block">{item.productName}</span>
                      <span className="text-xs text-slate-500 font-mono">
                        P.V. {formatCurrency(item.unitPrice)} · Costo {formatCurrency(item.costPrice)}
                      </span>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span className="px-2.5 py-1 rounded-md bg-slate-100 text-slate-700 font-semibold border border-slate-200 text-xs">
                        {item.categoryName}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-center font-mono font-black text-slate-900 text-base whitespace-nowrap">
                      {item.unitsSold}
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                      {formatCurrency(item.totalRevenue)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-slate-600 whitespace-nowrap">
                      {formatCurrency(item.totalCost)}
                    </td>
                    <td
                      className={`py-3 px-3 text-right font-mono font-black whitespace-nowrap ${
                        item.grossProfit >= 0 ? "text-emerald-700" : "text-rose-700"
                      }`}
                    >
                      {formatCurrency(item.grossProfit)}
                    </td>
                    <td className="py-3 px-3 text-center whitespace-nowrap">
                      {getMarginBadge(item.marginPercent)}
                    </td>
                    <td className="py-3 px-3 text-center whitespace-nowrap">
                      {getRotationBadge(item.rotationLevel)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
