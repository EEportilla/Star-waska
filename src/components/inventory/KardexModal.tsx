"use client";

import { useState, useEffect } from "react";
import { InventoryKardex, Product } from "@/types";
import { formatDatePeru } from "@/lib/utils";
import {
  X,
  History,
  ArrowUpRight,
  ArrowDownLeft,
  RotateCw,
  FileSpreadsheet,
} from "lucide-react";

interface KardexModalProps {
  isOpen: boolean;
  kardexEntries: InventoryKardex[];
  products: Product[];
  selectedProduct: Product | null;
  onClose: () => void;
}

export function KardexModal({
  isOpen,
  kardexEntries,
  products,
  selectedProduct,
  onClose,
}: KardexModalProps) {
  const [filterProductId, setFilterProductId] = useState<string>(selectedProduct?.id || "");

  useEffect(() => {
    if (isOpen) {
      setFilterProductId(selectedProduct?.id || "");
    }
  }, [isOpen, selectedProduct]);

  if (!isOpen) return null;

  const filteredEntries = kardexEntries
    .filter((entry) => (filterProductId ? entry.product_id === filterProductId : true))
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  const getProductName = (prodId: string) => {
    const p = products.find((prod) => prod.id === prodId);
    return p ? p.name : "Producto desconocido";
  };

  const getMovementBadge = (type: string) => {
    switch (type) {
      case "restock":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-bold">
            <ArrowDownLeft className="w-3 h-3 text-emerald-600" />
            <span>Entrada / Reposición</span>
          </span>
        );
      case "sale_pos":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-bold">
            <ArrowUpRight className="w-3 h-3 text-amber-600" />
            <span>Salida Venta POS</span>
          </span>
        );
      case "sale_delivery":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-purple-50 text-purple-800 border border-purple-200 text-[11px] font-bold">
            <ArrowUpRight className="w-3 h-3 text-purple-600" />
            <span>Salida Delivery</span>
          </span>
        );
      case "cancellation":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-50 text-rose-800 border border-rose-200 text-[11px] font-bold">
            <RotateCw className="w-3 h-3 text-rose-600" />
            <span>Reversión / Cancelación</span>
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 text-blue-800 border border-blue-200 text-[11px] font-bold">
            <RotateCw className="w-3 h-3 text-blue-600" />
            <span>Ajuste Manual</span>
          </span>
        );
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm"
    >
      <div className="w-full max-w-4xl bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xl flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-800 border border-blue-200 flex items-center justify-center">
              <History className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">Libro de Kardex & Trazabilidad de Stock</h2>
              <p className="text-xs text-slate-500">
                Registro cronológico inmutable de entradas, salidas y ajustes con hora local de Lima.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar historial Kardex"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Filter bar */}
        <div className="p-3 border-b border-slate-200 bg-white flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 flex-1 max-w-sm">
            <span className="font-semibold text-slate-600">Filtrar por Producto:</span>
            <select
              value={filterProductId}
              onChange={(e) => setFilterProductId(e.target.value)}
              className="flex-1 bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
            >
              <option value="">Todos los Productos</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div className="text-xs text-slate-500 font-medium">
            Total registros: <strong className="text-slate-800">{filteredEntries.length}</strong>
          </div>
        </div>

        {/* Table Content */}
        <div className="flex-1 overflow-y-auto">
          <table className="w-full text-left text-xs text-slate-700">
            <thead className="bg-slate-100 text-slate-600 font-bold uppercase tracking-wider text-[10px] sticky top-0 border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-3">Fecha & Hora</th>
                <th className="py-2.5 px-3">Producto</th>
                <th className="py-2.5 px-3">Tipo de Movimiento</th>
                <th className="py-2.5 px-3 text-center">Stock Ant.</th>
                <th className="py-2.5 px-3 text-center">Cantidad</th>
                <th className="py-2.5 px-3 text-center">Stock Final</th>
                <th className="py-2.5 px-3">Responsable</th>
                <th className="py-2.5 px-3">Observaciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredEntries.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-10 text-slate-400">
                    <FileSpreadsheet className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                    <p className="font-semibold text-slate-600">No hay movimientos registrados en el Kardex</p>
                  </td>
                </tr>
              ) : (
                filteredEntries.map((entry) => (
                  <tr key={entry.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-2.5 px-3 whitespace-nowrap font-mono text-[11px] text-slate-600">
                      {formatDatePeru(entry.created_at)}
                    </td>
                    <td className="py-2.5 px-3 font-bold text-slate-900 truncate max-w-[180px]">
                      {getProductName(entry.product_id)}
                    </td>
                    <td className="py-2.5 px-3">
                      {getMovementBadge(entry.movement_type)}
                    </td>
                    <td className="py-2.5 px-3 text-center font-mono font-semibold text-slate-600">
                      {entry.previous_stock}
                    </td>
                    <td className="py-2.5 px-3 text-center font-mono font-black">
                      <span className={entry.quantity > 0 ? "text-emerald-700 font-extrabold" : "text-rose-700 font-extrabold"}>
                        {entry.quantity > 0 ? `+${entry.quantity}` : entry.quantity}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-center font-mono font-bold text-slate-900">
                      {entry.final_stock}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600 text-[11px]">
                      {entry.created_by || "Sistema"}
                    </td>
                    <td className="py-2.5 px-3 text-slate-500 text-[11px]">
                      {entry.notes || "—"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Footer */}
        <div className="p-3 bg-slate-50 border-t border-slate-200 flex items-center justify-end">
          <button
            type="button"
            onClick={onClose}
            className="py-1.5 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs transition-colors"
          >
            Cerrar Libro
          </button>
        </div>
      </div>
    </div>
  );
}
