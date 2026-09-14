"use client";

import Link from "next/link";
import { OrderStatus } from "@/types";
import { 
  ArrowLeft, 
  Truck, 
  Search, 
  Clock, 
  PackageCheck, 
  Send, 
  CheckCircle2, 
  LayoutList,
  MapPin
} from "lucide-react";

interface DeliveryHeaderProps {
  activeTab: "panel" | "tracking";
  selectedStatus: OrderStatus | "all";
  searchQuery: string;
  ordersCounts: {
    all: number;
    pending: number;
    preparing: number;
    in_transit: number;
    delivered: number;
  };
  onSelectTab: (tab: "panel" | "tracking") => void;
  onSelectStatus: (status: OrderStatus | "all") => void;
  onSearchChange: (q: string) => void;
}

export function DeliveryHeader({
  activeTab,
  selectedStatus,
  searchQuery,
  ordersCounts,
  onSelectTab,
  onSelectStatus,
  onSearchChange,
}: DeliveryHeaderProps) {
  const statusTabs: { id: OrderStatus | "all"; label: string; count: number; icon: React.ElementType }[] = [
    { id: "all", label: "Todos", count: ordersCounts.all, icon: LayoutList },
    { id: "pending", label: "Pendientes", count: ordersCounts.pending, icon: Clock },
    { id: "preparing", label: "En Preparación", count: ordersCounts.preparing, icon: PackageCheck },
    { id: "in_transit", label: "En Ruta", count: ordersCounts.in_transit, icon: Send },
    { id: "delivered", label: "Entregados", count: ordersCounts.delivered, icon: CheckCircle2 },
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
                Logística & Despacho en Vivo
              </h1>
              <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-purple-50 text-purple-700 border border-purple-200">
                Módulo 5 • Realtime
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Asignación de motorizados y trazabilidad en vivo en 4 estados de entrega.
            </p>
          </div>
        </div>

        {/* View mode toggle */}
        <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200">
          <button
            type="button"
            onClick={() => onSelectTab("panel")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
              activeTab === "panel"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Panel Despachador
          </button>
          <button
            type="button"
            onClick={() => onSelectTab("tracking")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all ${
              activeTab === "tracking"
                ? "bg-white text-purple-700 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <MapPin className="w-3.5 h-3.5 text-purple-600" />
            <span>Rastreador en Vivo</span>
          </button>
        </div>
      </div>

      {/* Status Bar & Search Filter (Only in Panel mode) */}
      {activeTab === "panel" && (
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3 rounded-xl border border-slate-200 shadow-xs">
          {/* Status Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
            {statusTabs.map((tab) => {
              const Icon = tab.icon;
              const isSelected = selectedStatus === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => onSelectStatus(tab.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all border ${
                    isSelected
                      ? "bg-purple-600 text-white border-purple-600 shadow-xs"
                      : "bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                  <span
                    className={`ml-1 px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                      isSelected
                        ? "bg-white text-purple-900 font-black"
                        : "bg-slate-200 text-slate-700 font-bold"
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Search input */}
          <div className="relative flex-1 min-w-[220px] max-w-xs">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Buscar por # Orden o Cliente..."
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500"
            />
          </div>
        </div>
      )}
    </div>
  );
}
