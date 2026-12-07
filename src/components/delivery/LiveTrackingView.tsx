"use client";

import { useState } from "react";
import { Order, OrderStatus } from "@/types";
import { formatCurrency } from "@/lib/utils";
import {
  Clock,
  PackageCheck,
  Send,
  CheckCircle2,
  MapPin,
  Phone,
  Truck,
  Store,
  Navigation,
  MessageCircle,
  Search,
} from "lucide-react";

interface LiveTrackingViewProps {
  orders: Order[];
  currentOrder: Order | null;
  onSelectOrder: (order: Order) => void;
}

export function LiveTrackingView({
  orders,
  currentOrder,
  onSelectOrder,
}: LiveTrackingViewProps) {
  const [searchCode, setSearchCode] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const handleSearchOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchCode.trim()) return;

    const found = orders.find(
      (o) => o.order_number.toLowerCase().includes(searchCode.trim().toLowerCase())
    );

    if (found) {
      onSelectOrder(found);
      setErrorMsg("");
    } else {
      setErrorMsg(`No se encontró pedido con código: ${searchCode}`);
    }
  };

  const activeOrder = currentOrder || orders[0];

  if (!activeOrder) {
    return (
      <div className="bg-white p-8 rounded-xl border border-slate-200 text-center text-slate-500">
        <Truck className="w-12 h-12 mx-auto text-slate-300 mb-2" />
        <h3 className="font-bold text-slate-700">No hay órdenes de delivery registradas</h3>
        <p className="text-xs text-slate-400 mt-1">Realiza un pedido desde la tienda online para ver el rastreo.</p>
      </div>
    );
  }

  const delivery = activeOrder.delivery;

  const steps: { status: OrderStatus; title: string; desc: string; icon: React.ElementType }[] = [
    {
      status: "pending",
      title: "1. Orden Recibida",
      desc: "Registrada en el sistema de StarWaska",
      icon: Clock,
    },
    {
      status: "preparing",
      title: "2. En Preparación",
      desc: "Empaquetando bebidas heladas y botanas",
      icon: PackageCheck,
    },
    {
      status: "in_transit",
      title: "3. En Ruta de Entrega",
      desc: delivery?.driver ? `Asignado a ${delivery.driver.full_name}` : "Motorizado en camino al domicilio",
      icon: Send,
    },
    {
      status: "delivered",
      title: "4. Pedido Entregado",
      desc: "Entrega completada y comprobante finalizado",
      icon: CheckCircle2,
    },
  ];

  const getStepIndex = (status: OrderStatus) => {
    switch (status) {
      case "pending": return 0;
      case "preparing": return 1;
      case "in_transit": return 2;
      case "delivered": return 3;
      case "cancelled": return -1;
      default: return -1;
    }
  };

  const currentStepIndex = getStepIndex(activeOrder.status);

  return (
    <div className="space-y-6">
      {/* Search Tracker Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <form onSubmit={handleSearchOrder} className="flex items-center gap-2 flex-1 max-w-md">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchCode}
              onChange={(e) => {
                setSearchCode(e.target.value);
                setErrorMsg("");
              }}
              placeholder="Ingresa el código de orden (ej: ORD-...)..."
              className="w-full pl-9 pr-3 py-1.5 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-500 font-mono"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs transition-colors shadow-sm"
          >
            Buscar
          </button>
        </form>

        {errorMsg && (
          <p className="text-xs text-rose-700 font-semibold bg-rose-50 px-3 py-1 rounded-lg border border-rose-200">
            {errorMsg}
          </p>
        )}

        {/* Quick order picker */}
        <div className="flex items-center gap-2 text-xs">
          <span className="text-slate-500 font-semibold">Órdenes activas:</span>
          <select
            value={activeOrder.id}
            onChange={(e) => {
              const selected = orders.find((o) => o.id === e.target.value);
              if (selected) onSelectOrder(selected);
            }}
            className="bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1 text-xs text-slate-800 font-mono focus:outline-none focus:ring-1 focus:ring-purple-500"
          >
            {orders.map((o) => (
              <option key={o.id} value={o.id}>
                {o.order_number} - {o.delivery?.recipient_name || "Cliente"} ({o.status})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Grid: Live Tracking & Stepper */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: 4-Step Timeline & Order Status */}
        <div className="lg:col-span-7 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-6">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100">
            <div>
              <span className="text-xs font-bold uppercase text-slate-400 block tracking-wider">
                Seguimiento en Tiempo Real
              </span>
              <h2 className="text-xl font-black text-slate-900 font-mono">
                {activeOrder.order_number}
              </h2>
            </div>

            <span
              className={`px-3 py-1 rounded-full text-xs font-bold uppercase border ${
                activeOrder.status === "cancelled"
                  ? "bg-rose-50 text-rose-700 border-rose-200"
                  : activeOrder.status === "delivered"
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : activeOrder.status === "preparing"
                  ? "bg-blue-50 text-blue-700 border-blue-200"
                  : activeOrder.status === "pending"
                  ? "bg-amber-50 text-amber-800 border-amber-200"
                  : "bg-purple-50 text-purple-700 border-purple-200"
              }`}
            >
              {activeOrder.status === "in_transit"
                ? "Motorizado en Ruta"
                : activeOrder.status === "preparing"
                ? "En Preparación"
                : activeOrder.status === "delivered"
                ? "Entregado"
                : activeOrder.status === "cancelled"
                ? "Cancelado"
                : "Pendiente"}
            </span>
          </div>

          {/* Stepper Component (4 States) */}
          <div className="relative pl-6 space-y-8 before:absolute before:left-2.5 before:top-3 before:bottom-3 before:w-0.5 before:bg-slate-200">
            {steps.map((step, idx) => {
              const Icon = step.icon;
              const isPassed = idx <= currentStepIndex;
              const isCurrent = idx === currentStepIndex;

              return (
                <div key={step.status} className="relative flex items-start gap-4 group">
                  {/* Step Pin Circle */}
                  <div
                    className={`absolute -left-6 w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold transition-all shadow-sm ${
                      isCurrent
                        ? "bg-purple-600 text-white ring-4 ring-purple-100 scale-110"
                        : isPassed
                        ? "bg-emerald-600 text-white"
                        : "bg-slate-100 text-slate-400 border border-slate-300"
                    }`}
                  >
                    {isPassed && !isCurrent ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : (
                      <Icon className="w-3 h-3" />
                    )}
                  </div>

                  <div className="flex-1">
                    <h4
                      className={`text-sm font-bold ${
                        isCurrent
                          ? "text-purple-700 font-black"
                          : isPassed
                          ? "text-slate-900"
                          : "text-slate-400"
                      }`}
                    >
                      {step.title}
                    </h4>
                    <p className="text-xs text-slate-500 mt-0.5">{step.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Driver Card (if assigned) */}
          {delivery?.driver && (() => {
            const rawDigits = (delivery.driver.phone || "").replace(/\D/g, "");
            const hasValidPhone = rawDigits.length >= 9;
            const waNumber = hasValidPhone
              ? rawDigits.startsWith("51") && rawDigits.length >= 11
                ? rawDigits
                : `51${rawDigits}`
              : null;

            return (
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-full bg-purple-100 text-purple-800 flex items-center justify-center font-bold text-sm border border-purple-200 flex-shrink-0">
                      <Truck className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-[10px] uppercase font-bold text-slate-500 block">
                        Repartidor Asignado
                      </span>
                      <h4 className="font-bold text-slate-900 text-sm truncate">
                        {delivery.driver.full_name}
                      </h4>
                      <span className="text-xs text-slate-500 font-mono block">
                        {delivery.driver.phone || "Sin teléfono registrado"}
                      </span>
                    </div>
                  </div>

                  {hasValidPhone && waNumber && (
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <a
                        href={`tel:${rawDigits}`}
                        className="p-2 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 transition-colors shadow-sm"
                        title="Llamar al motorizado"
                      >
                        <Phone className="w-4 h-4 text-blue-600" />
                      </a>
                      <a
                        href={`https://wa.me/${waNumber}?text=${encodeURIComponent(
                          `Hola ${delivery.driver.full_name}, consulto por el pedido ${activeOrder.order_number}`
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 transition-colors shadow-sm"
                        title="Enviar WhatsApp"
                      >
                        <MessageCircle className="w-4 h-4 text-emerald-600" />
                      </a>
                    </div>
                  )}
                </div>
              </div>
            );
          })()}
        </div>

        {/* Right: Map Simulation & Destination Details */}
        <div className="lg:col-span-5 space-y-6">
          {/* Simulated Map */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
            <div className="p-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
                <Navigation className="w-4 h-4 text-purple-600" />
                <span>Monitoreo de Despacho</span>
              </div>
              <span className="text-[11px] font-mono text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                {activeOrder.status === "in_transit" ? "En Ruta" : "Seguimiento"}
              </span>
            </div>

            {/* Map Canvas Simulator */}
            <div className="relative h-64 bg-slate-100 p-4 flex flex-col justify-between overflow-hidden">
              {/* Grid map pattern */}
              <div className="absolute inset-0 opacity-15 bg-[radial-gradient(#475569_1px,transparent_1px)] [background-size:16px_16px]" />

              {/* Origin Marker */}
              <div className="relative z-10 flex items-center gap-2 bg-white/95 p-2 rounded-lg border border-slate-200 shadow-sm w-fit">
                <Store className="w-4 h-4 text-amber-600 flex-shrink-0" />
                <div className="text-[11px] leading-tight">
                  <span className="font-bold text-slate-900 block">Tienda StarWaska</span>
                  <span className="text-slate-500">Av. San Carlos 1980</span>
                </div>
              </div>

              {/* Order Status Pill */}
              <div
                className={`relative z-10 self-center flex items-center gap-2 px-3 py-1.5 rounded-full shadow-lg text-xs font-bold ${
                  activeOrder.status === "cancelled"
                    ? "bg-rose-600 text-white"
                    : activeOrder.status === "delivered"
                    ? "bg-emerald-600 text-white"
                    : "bg-purple-600 text-white"
                }`}
              >
                <Truck className="w-3.5 h-3.5" />
                <span>
                  {activeOrder.status === "pending"
                    ? "Esperando confirmación"
                    : activeOrder.status === "preparing"
                    ? "Preparando en tienda"
                    : activeOrder.status === "in_transit"
                    ? "En ruta hacia destino"
                    : activeOrder.status === "delivered"
                    ? "Entregado en destino"
                    : "Pedido cancelado"}
                </span>
              </div>

              {/* Destination Marker */}
              <div className="relative z-10 self-end flex items-center gap-2 bg-white/95 p-2 rounded-lg border border-slate-200 shadow-sm w-fit">
                <MapPin className="w-4 h-4 text-rose-600 flex-shrink-0" />
                <div className="text-[11px] leading-tight text-right">
                  <span className="font-bold text-slate-900 block">
                    {delivery?.recipient_name || "Destino"}
                  </span>
                  <span className="text-slate-500 truncate max-w-[150px] block">
                    {delivery?.delivery_address}
                  </span>
                </div>
              </div>
            </div>

            {/* Order Items Snapshot */}
            <div className="p-4 bg-white border-t border-slate-200 space-y-2 text-xs">
              <span className="text-[10px] font-bold uppercase text-slate-400 block">
                Detalle del Pedido:
              </span>
              <div className="space-y-1">
                {activeOrder.items?.map((item, idx) => (
                  <div key={idx} className="flex justify-between text-slate-600">
                    <span>{item.quantity}x {item.product?.name || "Bebida"}</span>
                    <span className="font-mono font-bold text-slate-800">{formatCurrency(item.subtotal)}</span>
                  </div>
                ))}
              </div>
              <div className="pt-2 border-t border-slate-100 flex justify-between font-bold text-slate-900 text-sm">
                <span>Total a Cobrar:</span>
                <span className="text-amber-700 font-mono">{formatCurrency(activeOrder.total)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
