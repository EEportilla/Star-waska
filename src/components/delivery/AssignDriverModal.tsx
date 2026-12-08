"use client";

import { useState, useEffect } from "react";
import { Order } from "@/types";
import { ActiveDriver } from "@/lib/services/delivery-service";
import { X, Truck, Phone, CheckCircle2, UserCheck, AlertCircle } from "lucide-react";

interface AssignDriverModalProps {
  isOpen: boolean;
  order: Order | null;
  drivers: ActiveDriver[];
  onClose: () => void;
  onAssign: (order: Order, driver: ActiveDriver) => void | Promise<void>;
}

export function AssignDriverModal({
  isOpen,
  order,
  drivers,
  onClose,
  onAssign,
}: AssignDriverModalProps) {
  const [selectedDriverId, setSelectedDriverId] = useState<string>("");

  useEffect(() => {
    if (isOpen && order) {
      setSelectedDriverId(order.delivery?.driver_id || drivers[0]?.id || "");
    }
  }, [isOpen, order, drivers]);

  if (!isOpen || !order) return null;

  const handleConfirm = () => {
    const driver = drivers.find((d) => d.id === selectedDriverId);
    if (driver) {
      onAssign(order, driver);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="assign-driver-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm select-none"
    >
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xl flex flex-col">
        {/* Header */}
        <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-purple-100 text-purple-800 border border-purple-200 flex items-center justify-center">
              <Truck className="w-4 h-4" />
            </div>
            <div>
              <h3 id="assign-driver-modal-title" className="text-sm font-bold text-slate-900">
                Asignar Repartidor / Motorizado
              </h3>
              <p className="text-[11px] text-slate-500 font-mono">
                Orden: {order.order_number}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar modal de asignación"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Driver Selection List */}
        <div className="p-5 space-y-3">
          <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
            Selecciona el Repartidor Activo (Base de Datos):
          </label>

          {drivers.length === 0 ? (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
              <span>
                No hay repartidores activos registrados con rol <code>driver</code> en la base de datos.
              </span>
            </div>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {drivers.map((driver) => {
                const isSelected = selectedDriverId === driver.id;
                const isAvailable = driver.active_orders_count === 0;

                return (
                  <button
                    key={driver.id}
                    type="button"
                    onClick={() => setSelectedDriverId(driver.id)}
                    className={`w-full p-3 rounded-xl border text-left flex items-center justify-between gap-3 transition-all ${
                      isSelected
                        ? "bg-purple-50 border-purple-500 shadow-sm"
                        : "bg-white hover:bg-slate-50 border-slate-200"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-lg flex items-center justify-center font-bold text-xs flex-shrink-0 ${
                          isSelected
                            ? "bg-purple-600 text-white"
                            : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        <UserCheck className="w-4 h-4" />
                      </div>

                      <div className="min-w-0">
                        <span className="font-bold text-slate-900 text-xs sm:text-sm block truncate">
                          {driver.full_name}
                        </span>
                        <span className="text-[11px] text-slate-500 flex items-center gap-1">
                          <Phone className="w-3 h-3 text-slate-400" />
                          <span>{driver.phone || "Sin teléfono registrado"}</span>
                        </span>
                      </div>
                    </div>

                    <div className="text-right text-[11px] flex-shrink-0">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-md font-semibold ${
                          isAvailable
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : "bg-amber-50 text-amber-700 border border-amber-200"
                        }`}
                      >
                        {isAvailable ? "Disponible" : "En ruta"}
                      </span>
                      <span className="block text-slate-400 mt-0.5 font-mono">
                        {driver.active_orders_count} en curso
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2 px-3 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-colors border border-slate-200"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={!selectedDriverId || drivers.length === 0}
            onClick={handleConfirm}
            className="flex-1 py-2 px-3 rounded-lg bg-purple-600 hover:bg-purple-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-sm transition-all"
          >
            <CheckCircle2 className="w-4 h-4 font-bold" />
            <span>Confirmar Asignación</span>
          </button>
        </div>
      </div>
    </div>
  );
}
