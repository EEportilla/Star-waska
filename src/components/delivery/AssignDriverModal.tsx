"use client";

import { useState } from "react";
import { Order } from "@/types";
import { ACTIVE_DRIVERS, DeliveryDriver } from "@/lib/data/drivers-data";
import { X, Truck, Phone, CheckCircle2, UserCheck } from "lucide-react";

interface AssignDriverModalProps {
  isOpen: boolean;
  order: Order | null;
  onClose: () => void;
  onAssign: (order: Order, driver: DeliveryDriver) => void;
}

export function AssignDriverModal({
  isOpen,
  order,
  onClose,
  onAssign,
}: AssignDriverModalProps) {
  const [selectedDriverId, setSelectedDriverId] = useState<string>(
    order?.delivery?.driver_id || ACTIVE_DRIVERS[0]?.id || ""
  );

  if (!isOpen || !order) return null;

  const handleConfirm = () => {
    const driver = ACTIVE_DRIVERS.find((d) => d.id === selectedDriverId);
    if (driver) {
      onAssign(order, driver);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in select-none">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xl flex flex-col">
        {/* Header */}
        <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-purple-100 text-purple-800 border border-purple-200 flex items-center justify-center">
              <Truck className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">Asignar Repartidor / Motorizado</h3>
              <p className="text-[11px] text-slate-500 font-mono">
                Orden: {order.order_number}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Driver Selection List */}
        <div className="p-5 space-y-3">
          <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
            Selecciona el Repartidor Disponible:
          </label>

          <div className="space-y-2">
            {ACTIVE_DRIVERS.map((driver) => {
              const isSelected = selectedDriverId === driver.id;

              return (
                <button
                  key={driver.id}
                  type="button"
                  onClick={() => setSelectedDriverId(driver.id)}
                  className={`w-full p-3 rounded-xl border text-left flex items-center justify-between gap-3 transition-all ${
                    isSelected
                      ? "bg-purple-50 border-purple-500 shadow-xs"
                      : "bg-white hover:bg-slate-50 border-slate-200"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-9 h-9 rounded-lg flex items-center justify-center font-bold text-xs ${
                        isSelected
                          ? "bg-purple-600 text-white"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      <UserCheck className="w-4 h-4" />
                    </div>

                    <div>
                      <span className="font-bold text-slate-900 text-xs sm:text-sm block">
                        {driver.full_name}
                      </span>
                      <span className="text-[11px] text-slate-500 block">
                        {driver.vehicle_type} • Placa: {driver.vehicle_plate}
                      </span>
                    </div>
                  </div>

                  <div className="text-right text-[11px]">
                    <span
                      className={`inline-block px-2 py-0.5 rounded-md font-semibold ${
                        driver.is_available
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          : "bg-slate-100 text-slate-600 border border-slate-200"
                      }`}
                    >
                      {driver.is_available ? "Disponible" : "Ocupado"}
                    </span>
                    <span className="block text-slate-400 mt-0.5 font-mono">
                      {driver.current_orders_count} en curso
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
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
            onClick={handleConfirm}
            className="flex-1 py-2 px-3 rounded-lg bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-xs transition-all"
          >
            <CheckCircle2 className="w-4 h-4 font-bold" />
            <span>Confirmar Asignación</span>
          </button>
        </div>
      </div>
    </div>
  );
}
