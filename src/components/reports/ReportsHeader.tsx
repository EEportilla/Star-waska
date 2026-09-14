"use client";

import Link from "next/link";
import { 
  ArrowLeft, 
  BarChart3, 
  Printer, 
  Download, 
  Calendar, 
  Clock, 
  FileText 
} from "lucide-react";

interface ReportsHeaderProps {
  selectedPeriod: "shift" | "today" | "week" | "month";
  activeTab: "summary" | "rotation" | "restock" | "receipts";
  onSelectPeriod: (p: "shift" | "today" | "week" | "month") => void;
  onSelectTab: (t: "summary" | "rotation" | "restock" | "receipts") => void;
  onPrintShiftReport: () => void;
}

export function ReportsHeader({
  selectedPeriod,
  activeTab,
  onSelectPeriod,
  onSelectTab,
  onPrintShiftReport,
}: ReportsHeaderProps) {
  const tabs = [
    { id: "summary", label: "Corte de Caja & Arqueo", icon: FileText },
    { id: "rotation", label: "Rotación de Marcas", icon: BarChart3 },
    { id: "restock", label: "Sugerencias de Compra", icon: Calendar },
    { id: "receipts", label: "Historial de Comprobantes", icon: Clock },
  ];

  return (
    <div className="space-y-4 select-none">
      {/* Top Navbar */}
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
                Facturación & Reportes Administrativos
              </h1>
              <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200">
                Módulo 6 • B2B Analytics
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Corte de caja por turno, rotación de marcas, reposición de inventario y emisión de comprobantes.
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onPrintShiftReport}
            className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center gap-1.5 transition-colors shadow-xs"
          >
            <Printer className="w-4 h-4 text-amber-400" />
            <span>Imprimir Arqueo de Turno</span>
          </button>
        </div>
      </div>

      {/* Tabs & Period Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3 rounded-xl border border-slate-200 shadow-xs">
        {/* Navigation Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
          {tabs.map((t) => {
            const Icon = t.icon;
            const isSelected = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onSelectTab(t.id as any)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all border ${
                  isSelected
                    ? "bg-rose-600 text-white border-rose-600 shadow-xs"
                    : "bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Period Selector */}
        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg border border-slate-200 text-xs">
          <span className="text-[11px] font-semibold text-slate-500 px-1.5">Periodo:</span>
          {(["shift", "today", "week", "month"] as const).map((p) => {
            const labels = {
              shift: "Turno Actual",
              today: "Hoy",
              week: "7 Días",
              month: "Mes",
            };
            const isSelected = selectedPeriod === p;
            return (
              <button
                key={p}
                type="button"
                onClick={() => onSelectPeriod(p)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-all ${
                  isSelected
                    ? "bg-white text-slate-900 shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {labels[p]}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
