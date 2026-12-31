"use client";

import { useState, useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import type { DeliveryZone } from "@/types";
import { saveDeliveryZone, toggleDeliveryZoneActive } from "@/lib/services/settings-service";
import { formatCurrency } from "@/lib/utils";
import {
  MapPin,
  Plus,
  Pencil,
  Clock,
  CheckCircle2,
  XCircle,
  X,
  Loader2,
  AlertCircle,
  Truck,
} from "lucide-react";

const LocationPickerMap = dynamic(() => import("@/components/maps/LocationPickerMap"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-56 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-center text-sm text-slate-500">
      Cargando mapa de zona...
    </div>
  ),
});

interface DeliveryZonesManagerProps {
  zones: DeliveryZone[];
  defaultCenterLat: number;
  defaultCenterLng: number;
  onZonesChanged: (zones: DeliveryZone[]) => void;
  onNotify: (type: "success" | "error", message: string) => void;
}

export function DeliveryZonesManager({
  zones,
  defaultCenterLat,
  defaultCenterLng,
  onZonesChanged,
  onNotify,
}: DeliveryZonesManagerProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingZone, setEditingZone] = useState<DeliveryZone | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  // Modal form state
  const [name, setName] = useState("");
  const [fee, setFee] = useState("5.00");
  const [minOrder, setMinOrder] = useState("0");
  const [estMinutes, setEstMinutes] = useState("35");
  const [displayOrder, setDisplayOrder] = useState("0");
  const [centerLat, setCenterLat] = useState(defaultCenterLat);
  const [centerLng, setCenterLng] = useState(defaultCenterLng);
  const [isActive, setIsActive] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!isModalOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isSaving) {
        setIsModalOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isModalOpen, isSaving]);

  const activeZonesCount = zones.filter((z) => z.is_active).length;

  const openCreateModal = () => {
    setEditingZone(null);
    setName("");
    setFee("6.00");
    setMinOrder("0");
    setEstMinutes("35");
    setDisplayOrder(String(zones.length + 1));
    setCenterLat(defaultCenterLat);
    setCenterLng(defaultCenterLng);
    setIsActive(true);
    setFormError(null);
    setIsModalOpen(true);
  };

  const openEditModal = (zone: DeliveryZone) => {
    setEditingZone(zone);
    setName(zone.name);
    setFee(zone.fee.toFixed(2));
    setMinOrder(zone.min_order_amount.toFixed(2));
    setEstMinutes(String(zone.estimated_minutes));
    setDisplayOrder(String(zone.display_order));
    setCenterLat(zone.center_lat);
    setCenterLng(zone.center_lng);
    setIsActive(zone.is_active);
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleSaveZone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;

    if (editingZone?.is_active && !isActive && activeZonesCount <= 1) {
      setFormError("Debe permanecer al menos una zona de delivery activa.");
      return;
    }

    setIsSaving(true);
    setFormError(null);

    const res = await saveDeliveryZone({
      id: editingZone?.id,
      name,
      fee: Number(fee),
      min_order_amount: Number(minOrder || "0"),
      estimated_minutes: Number(estMinutes || "35"),
      center_lat: centerLat,
      center_lng: centerLng,
      display_order: Number(displayOrder || "0"),
      is_active: isActive,
    });

    if (!isMountedRef.current) return;
    setIsSaving(false);

    if (!res.success || !res.zone) {
      setFormError(res.error || "No se pudo guardar la zona.");
      return;
    }

    const updatedList = editingZone
      ? zones.map((z) => (z.id === res.zone!.id ? res.zone! : z))
      : [...zones, res.zone];

    updatedList.sort((a, b) => a.display_order - b.display_order || a.name.localeCompare(b.name));
    onZonesChanged(updatedList);
    setIsModalOpen(false);
    onNotify(
      "success",
      editingZone
        ? `Zona "${res.zone.name}" actualizada correctamente.`
        : `Zona "${res.zone.name}" creada con éxito.`
    );
  };

  const handleToggleZone = async (zone: DeliveryZone) => {
    if (togglingId) return;

    if (zone.is_active && activeZonesCount <= 1) {
      onNotify("error", "Debe quedar al menos una zona de delivery activa.");
      return;
    }

    setTogglingId(zone.id);
    const res = await toggleDeliveryZoneActive(zone.id, !zone.is_active);
    if (!isMountedRef.current) return;
    setTogglingId(null);

    if (!res.success || !res.zone) {
      onNotify("error", res.error || "No se pudo actualizar el estado de la zona.");
      return;
    }

    onZonesChanged(zones.map((z) => (z.id === res.zone!.id ? res.zone! : z)));
    onNotify(
      "success",
      res.zone.is_active
        ? `Zona "${res.zone.name}" activada para delivery.`
        : `Zona "${res.zone.name}" desactivada.`
    );
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="p-5 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-700 border border-purple-200 flex items-center justify-center flex-shrink-0">
            <Truck className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-black text-slate-900">
              Zonas de Cobertura & Tarifas de Delivery
            </h2>
            <p className="text-sm text-slate-600">
              Tarifas oficiales aplicadas automáticamente en el Checkout y validadas en PostgreSQL.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold flex items-center gap-2 shadow-sm transition-colors"
        >
          <Plus className="w-4 h-4 text-amber-400" />
          <span>Nueva Zona</span>
        </button>
      </div>

      {/* Mobile Cards View (< md) */}
      <div className="md:hidden divide-y divide-slate-200">
        {zones.length === 0 ? (
          <div className="py-10 px-4 text-center text-sm text-slate-500">
            No hay zonas registradas. Crea la primera zona de cobertura para activar envíos.
          </div>
        ) : (
          zones.map((zone) => {
            const isBusy = togglingId === zone.id;
            return (
              <div
                key={zone.id}
                className={`p-4 space-y-3 ${!zone.is_active ? "bg-slate-50/70" : "bg-white"}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <MapPin className="w-4 h-4 text-amber-600 flex-shrink-0" />
                    <div className="min-w-0">
                      <p
                        className={`font-bold text-sm truncate ${
                          zone.is_active ? "text-slate-900" : "text-slate-500 line-through"
                        }`}
                      >
                        {zone.name}
                      </p>
                      <p className="text-[11px] text-slate-500 font-mono">
                        {zone.center_lat.toFixed(4)}, {zone.center_lng.toFixed(4)}
                      </p>
                    </div>
                  </div>
                  {zone.is_active ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 flex-shrink-0">
                      Activa
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200 flex-shrink-0">
                      Inactiva
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                  <div>
                    <span className="text-[10px] text-slate-500 block">Tarifa</span>
                    <span className="font-mono font-black text-slate-900">{formatCurrency(zone.fee)}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 block">Mínimo</span>
                    <span className="font-mono font-semibold text-slate-700">
                      {zone.min_order_amount > 0 ? formatCurrency(zone.min_order_amount) : "S/ 0"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 block">Tiempo</span>
                    <span className="font-mono font-semibold text-slate-700">{zone.estimated_minutes} min</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => openEditModal(zone)}
                    disabled={isBusy}
                    className="py-2.5 px-3 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 font-bold text-xs flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    <Pencil className="w-3.5 h-3.5 text-amber-600" />
                    <span>Editar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleZone(zone)}
                    disabled={isBusy}
                    className={`py-2.5 px-3 rounded-xl border font-bold text-xs flex items-center justify-center gap-1.5 disabled:opacity-50 ${
                      zone.is_active
                        ? "bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200"
                        : "bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200"
                    }`}
                  >
                    {isBusy ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : zone.is_active ? (
                      "Desactivar"
                    ) : (
                      "Activar"
                    )}
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Desktop Table View (>= md) */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-left text-sm text-slate-700">
          <thead className="bg-slate-100 text-slate-600 font-bold uppercase tracking-wider text-xs border-b border-slate-200">
            <tr>
              <th className="py-3 px-4">Distrito / Zona</th>
              <th className="py-3 px-4 text-right">Tarifa Envío</th>
              <th className="py-3 px-4 text-right">Pedido Mínimo</th>
              <th className="py-3 px-4 text-center">Tiempo Est.</th>
              <th className="py-3 px-4 text-center">Estado</th>
              <th className="py-3 px-4 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {zones.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-10 text-center text-sm text-slate-500">
                  No hay zonas registradas. Crea la primera zona de cobertura para activar envíos.
                </td>
              </tr>
            ) : (
              zones.map((zone) => {
                const isBusy = togglingId === zone.id;
                return (
                  <tr
                    key={zone.id}
                    className={`hover:bg-slate-50 transition-colors ${!zone.is_active ? "bg-slate-50/60" : ""}`}
                  >
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2.5">
                        <MapPin className="w-4 h-4 text-amber-600 flex-shrink-0" />
                        <div>
                          <span
                            className={`font-bold block ${
                              zone.is_active ? "text-slate-900" : "text-slate-500 line-through"
                            }`}
                          >
                            {zone.name}
                          </span>
                          <span className="text-xs text-slate-500 font-mono">
                            {zone.center_lat.toFixed(4)}, {zone.center_lng.toFixed(4)}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-black text-slate-900 whitespace-nowrap">
                      {formatCurrency(zone.fee)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-slate-600 whitespace-nowrap">
                      {zone.min_order_amount > 0 ? formatCurrency(zone.min_order_amount) : "Sin mínimo"}
                    </td>
                    <td className="py-3.5 px-4 text-center whitespace-nowrap">
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 bg-slate-100 px-2.5 py-1 rounded-lg border border-slate-200 font-mono">
                        <Clock className="w-3.5 h-3.5 text-slate-500" />
                        {zone.estimated_minutes} min
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-center whitespace-nowrap">
                      {zone.is_active ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Activa</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200">
                          <XCircle className="w-3.5 h-3.5 text-rose-600" />
                          <span>Inactiva</span>
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(zone)}
                          disabled={isBusy}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 font-bold text-xs shadow-sm transition-colors disabled:opacity-50"
                        >
                          <Pencil className="w-3.5 h-3.5 text-amber-600" />
                          <span>Editar</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleZone(zone)}
                          disabled={isBusy}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border font-bold text-xs shadow-sm transition-colors disabled:opacity-50 ${
                            zone.is_active
                              ? "bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200"
                              : "bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200"
                          }`}
                        >
                          {isBusy ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : zone.is_active ? (
                            "Desactivar"
                          ) : (
                            "Activar"
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Modal Crear / Editar Zona */}
      {isModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="zone-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm"
        >
          <div className="w-full max-w-xl bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
            <div className="p-5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3">
              <div>
                <h3 id="zone-modal-title" className="text-base font-black text-slate-900">
                  {editingZone ? `Editar Zona: ${editingZone.name}` : "Nueva Zona de Cobertura"}
                </h3>
                <p className="text-xs text-slate-500">
                  Define el nombre del distrito, tarifa de envío, pedido mínimo y centro en el mapa.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                disabled={isSaving}
                aria-label="Cerrar formulario de zona"
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/70"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveZone} className="p-5 space-y-4 overflow-y-auto">
              {formError && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-2"
                >
                  <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-600" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="zone-name" className="text-xs font-bold text-slate-700 block mb-1">
                    Nombre de Zona / Distrito *
                  </label>
                  <input
                    id="zone-name"
                    type="text"
                    required
                    maxLength={80}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ej. El Tambo"
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                  />
                </div>

                <div>
                  <label htmlFor="zone-fee" className="text-xs font-bold text-slate-700 block mb-1">
                    Tarifa de Envío (S/) *
                  </label>
                  <input
                    id="zone-fee"
                    type="number"
                    required
                    min={0}
                    step="0.01"
                    value={fee}
                    onChange={(e) => setFee(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="zone-min" className="text-xs font-bold text-slate-700 block mb-1">
                    Pedido Mínimo (S/)
                  </label>
                  <input
                    id="zone-min"
                    type="number"
                    min={0}
                    step="0.01"
                    value={minOrder}
                    onChange={(e) => setMinOrder(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                  />
                </div>

                <div>
                  <label htmlFor="zone-eta" className="text-xs font-bold text-slate-700 block mb-1">
                    Tiempo Est. (min)
                  </label>
                  <input
                    id="zone-eta"
                    type="number"
                    min={5}
                    max={360}
                    value={estMinutes}
                    onChange={(e) => setEstMinutes(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                  />
                </div>

                <div>
                  <label htmlFor="zone-order" className="text-xs font-bold text-slate-700 block mb-1">
                    Orden Visual
                  </label>
                  <input
                    id="zone-order"
                    type="number"
                    min={0}
                    value={displayOrder}
                    onChange={(e) => setDisplayOrder(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                  />
                </div>
              </div>

              <LocationPickerMap
                lat={centerLat}
                lng={centerLng}
                label={name || "Centro de zona"}
                heightClassName="h-56"
                onChange={({ lat, lng }) => {
                  setCenterLat(lat);
                  setCenterLng(lng);
                }}
              />

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800">
                  Zona activa para recibir pedidos online
                </span>
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  aria-label="Zona activa"
                  className="w-4 h-4 accent-amber-600 cursor-pointer"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  disabled={isSaving}
                  className="px-4 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-2 shadow-sm disabled:opacity-50"
                >
                  {isSaving ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Guardando...</span>
                    </>
                  ) : (
                    <span>{editingZone ? "Guardar Cambios" : "Crear Zona"}</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
