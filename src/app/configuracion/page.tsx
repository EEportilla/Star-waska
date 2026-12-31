"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import type { DeliveryZone, StoreSettings } from "@/types";
import {
  DEFAULT_STORE_SETTINGS,
  getStoreSettings,
  getDeliveryZones,
} from "@/lib/services/settings-service";
import { AdminLayoutShell } from "@/components/navigation/AdminLayoutShell";
import { StoreSettingsForm } from "@/components/settings/StoreSettingsForm";
import { DeliveryZonesManager } from "@/components/settings/DeliveryZonesManager";
import {
  Building2,
  Truck,
  CheckCircle2,
  AlertCircle,
  Loader2,
  RefreshCw,
} from "lucide-react";

type SettingsTab = "business" | "zones";

export default function ConfiguracionPage() {
  const [activeTab, setActiveTab] = useState<SettingsTab>("business");
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_STORE_SETTINGS);
  const [zones, setZones] = useState<DeliveryZone[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const isMountedRef = useRef(true);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((type: "success" | "error", message: string) => {
    setToast({ type, message });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      if (isMountedRef.current) setToast(null);
      toastTimerRef.current = null;
    }, 3500);
  }, []);

  const loadConfig = useCallback(async () => {
    setIsLoading(true);
    try {
      const [fetchedSettings, fetchedZones] = await Promise.all([
        getStoreSettings(),
        getDeliveryZones({ includeInactive: true, allowFallback: false }),
      ]);
      if (!isMountedRef.current) return;
      setSettings(fetchedSettings);
      setZones(fetchedZones);
    } catch {
      if (isMountedRef.current) {
        showToast("error", "No se pudo cargar la configuración desde la base de datos.");
      }
    } finally {
      if (isMountedRef.current) setIsLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    isMountedRef.current = true;
    loadConfig();
    return () => {
      isMountedRef.current = false;
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
        toastTimerRef.current = null;
      }
    };
  }, [loadConfig]);

  return (
    <AdminLayoutShell
      activeTitle="Configuración del Negocio & Tarifas Delivery"
      activeSubtitle="Identidad comercial, pin GPS del local y zonas de cobertura"
    >
      <div className="space-y-6">
        {toast && (
          <div
            role={toast.type === "error" ? "alert" : "status"}
            className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl border shadow-lg text-sm font-bold flex items-center gap-2 ${
              toast.type === "success"
                ? "bg-white text-emerald-800 border-emerald-200"
                : "bg-white text-rose-700 border-rose-200"
            }`}
          >
            {toast.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
            )}
            <span>{toast.message}</span>
          </div>
        )}

        {/* Header + Tabs */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-black text-slate-900 tracking-tight">
              Configuración General de {settings.business_name}
            </h1>
            <p className="text-sm text-slate-600 mt-0.5">
              Personaliza los datos fiscales, fija la ubicación de tu local en el mapa y gestiona tus tarifas de envío.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <div
              role="tablist"
              aria-label="Secciones de configuración"
              className="grid grid-cols-2 sm:inline-flex w-full sm:w-auto bg-slate-100 p-1 rounded-xl border border-slate-200 gap-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "business"}
                onClick={() => setActiveTab("business")}
                className={`px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 sm:gap-2 transition-all ${
                  activeTab === "business"
                    ? "bg-white text-slate-900 shadow-sm border border-slate-200"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Building2 className="w-4 h-4 text-amber-600 flex-shrink-0" />
                <span className="truncate">Empresa</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "zones"}
                onClick={() => setActiveTab("zones")}
                className={`px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 sm:gap-2 transition-all ${
                  activeTab === "zones"
                    ? "bg-white text-slate-900 shadow-sm border border-slate-200"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Truck className="w-4 h-4 text-purple-600 flex-shrink-0" />
                <span className="truncate">Zonas ({zones.filter((z) => z.is_active).length})</span>
              </button>
            </div>

            <button
              type="button"
              onClick={loadConfig}
              disabled={isLoading}
              className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-sm font-bold flex items-center gap-1.5 shadow-sm disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? "animate-spin" : ""}`} />
              <span className="hidden sm:inline">Actualizar</span>
            </button>
          </div>
        </div>

        {isLoading ? (
          <div className="bg-white p-12 rounded-2xl border border-slate-200 shadow-sm flex flex-col items-center justify-center gap-2 text-slate-500">
            <Loader2 className="w-7 h-7 animate-spin text-amber-600" />
            <span className="text-sm font-semibold">Cargando configuración de la tienda...</span>
          </div>
        ) : activeTab === "business" ? (
          <StoreSettingsForm
            initialSettings={settings}
            onSaved={(saved) => {
              setSettings(saved);
              showToast("success", "Configuración de empresa y ubicación guardada en base de datos.");
            }}
          />
        ) : (
          <DeliveryZonesManager
            zones={zones}
            defaultCenterLat={settings.store_lat}
            defaultCenterLng={settings.store_lng}
            onZonesChanged={setZones}
            onNotify={showToast}
          />
        )}
      </div>
    </AdminLayoutShell>
  );
}
