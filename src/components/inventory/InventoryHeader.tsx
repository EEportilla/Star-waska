"use client";

import Link from "next/link";
import { 
  ArrowLeft, 
  Boxes, 
  AlertTriangle, 
  XCircle, 
  TrendingUp, 
  Plus, 
  Layers, 
  FileSpreadsheet 
} from "lucide-react";
import { formatCurrency } from "@/lib/utils";

interface InventoryHeaderProps {
  totalProductsCount: number;
  totalInventoryValue: number;
  lowStockCount: number;
  outOfStockCount: number;
  onOpenNewProductModal: () => void;
  onOpenRestockModal: () => void;
  onOpenGlobalKardex: () => void;
}

export function InventoryHeader({
  totalProductsCount,
  totalInventoryValue,
  lowStockCount,
  outOfStockCount,
  onOpenNewProductModal,
  onOpenRestockModal,
  onOpenGlobalKardex,
}: InventoryHeaderProps) {
  return (
    <div className="space-y-4 select-none">
      {/* Top Navbar Section */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="p-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-slate-900 transition-colors border border-slate-200"
            title="Regresar al Portal Principal"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-black text-slate-900 tracking-tight">
                Control de Inventario & Kardex
              </h1>
              <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
                Módulo 3
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Gestión centralizada de stock para tienda física POS y delivery con kardex valorizado.
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenGlobalKardex}
            className="px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs flex items-center gap-1.5 border border-slate-200 transition-colors shadow-xs"
          >
            <FileSpreadsheet className="w-4 h-4 text-slate-600" />
            <span>Auditoría Kardex</span>
          </button>

          <button
            type="button"
            onClick={onOpenRestockModal}
            className="px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 transition-colors shadow-xs"
          >
            <Layers className="w-4 h-4" />
            <span>Ingreso / Reposición</span>
          </button>

          <button
            type="button"
            onClick={onOpenNewProductModal}
            className="px-3.5 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs flex items-center gap-1.5 transition-colors shadow-xs"
          >
            <Plus className="w-4 h-4 font-extrabold" />
            <span>Nuevo Producto</span>
          </button>
        </div>
      </div>

      {/* Metric Cards KPI */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* Card 1: Total SKUs */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
              Total Catálogo
            </span>
            <p className="text-2xl font-black text-slate-900 mt-0.5">
              {totalProductsCount} <span className="text-xs font-medium text-slate-400">SKUs</span>
            </p>
          </div>
          <div className="p-2.5 rounded-lg bg-blue-50 text-blue-700 border border-blue-200">
            <Boxes className="w-5 h-5" />
          </div>
        </div>

        {/* Card 2: Valorizado */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
              Valor de Inventario
            </span>
            <p className="text-2xl font-black text-slate-900 mt-0.5 font-mono">
              {formatCurrency(totalInventoryValue)}
            </p>
          </div>
          <div className="p-2.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200">
            <TrendingUp className="w-5 h-5" />
          </div>
        </div>

        {/* Card 3: Stock Crítico */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
              Stock Crítico / Alertas
            </span>
            <p className="text-2xl font-black text-amber-700 mt-0.5">
              {lowStockCount} <span className="text-xs font-medium text-slate-400">artículos</span>
            </p>
          </div>
          <div className="p-2.5 rounded-lg bg-amber-50 text-amber-700 border border-amber-200">
            <AlertTriangle className="w-5 h-5" />
          </div>
        </div>

        {/* Card 4: Agotados */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
              Productos Agotados
            </span>
            <p className="text-2xl font-black text-rose-700 mt-0.5">
              {outOfStockCount} <span className="text-xs font-medium text-slate-400">artículos</span>
            </p>
          </div>
          <div className="p-2.5 rounded-lg bg-rose-50 text-rose-700 border border-rose-200">
            <XCircle className="w-5 h-5" />
          </div>
        </div>
      </div>
    </div>
  );
}
