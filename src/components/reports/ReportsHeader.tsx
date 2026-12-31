"use client";

import {
  BarChart3,
  Printer,
  Calendar,
  Clock,
  FileText,
} from "lucide-react";
import type { ReportPeriod } from "@/lib/services/reporting-service";

type ReportTab = "summary" | "rotation" | "restock" | "receipts";

interface ReportsHeaderProps {
  selectedPeriod: ReportPeriod;
  activeTab: ReportTab;
  onSelectPeriod: (p: ReportPeriod) => void;
  onSelectTab: (t: ReportTab) => void;
  onPrintShiftReport: () => void;
}

export function ReportsHeader({
  selectedPeriod,
  activeTab,
  onSelectPeriod,
  onSelectTab,
  onPrintShiftReport,
}: ReportsHeaderProps) {
  const tabs: { id: ReportTab; label: string; icon: React.ElementType }[] = [
    { id: "summary", label: "Corte de Caja & Arqueo", icon: FileText },
    { id: "rotation", label: "Rotación de Marcas", icon: BarChart3 },
    { id: "restock", label: "Sugerencias de Compra", icon: Calendar },
    { id: "receipts", label: "Historial de Comprobantes", icon: Clock },
  ];

  return (
    <div className="space-y-4">
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-black text-slate-900 tracking-tight">
              Facturación & Reportes Administrativos
            </h1>
            <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200">
              Auditoría
            </span>
          </div>
          <p className="text-xs text-slate-500">
            Corte de caja por turno, rotación de marcas, reposición de inventario y comprobantes.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onPrintShiftReport}
            className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center gap-1.5 transition-colors shadow-sm"
          >
            <Printer className="w-4 h-4 text-emerald-400" />
            <span>Imprimir Arqueo de Turno</span>
          </button>
        </div>
      </div>

      {/* Tabs & Period Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3 rounded-xl border border-slate-200 shadow-sm">
        {/* Navigation Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          {tabs.map((t) => {
            const Icon = t.icon;
            const isSelected = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onSelectTab(t.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all border ${
                  isSelected
                    ? "bg-rose-600 text-white border-rose-600 shadow-sm"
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
        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg border border-slate-200 text-xs w-full sm:w-auto max-w-full overflow-x-auto">
          <span className="hidden sm:inline text-[11px] font-semibold text-slate-500 px-1.5 flex-shrink-0">Periodo:</span>
          {(["shift", "today", "week", "month"] as const).map((p) => {
            const labels: Record<ReportPeriod, string> = {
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
                className={`px-2.5 py-1.5 sm:py-1 rounded-md text-[11px] font-bold whitespace-nowrap transition-all ${
                  isSelected
                    ? "bg-white text-slate-900 shadow-sm"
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
