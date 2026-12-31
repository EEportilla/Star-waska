"use client";

import { useState, useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import { Order, OrderStatus, StoreSettings } from "@/types";
import { DEFAULT_STORE_SETTINGS, getStoreSettings } from "@/lib/services/settings-service";
import { updateDriverLocation } from "@/lib/services/delivery-service";
import { formatCurrency } from "@/lib/utils";
import {
  Clock,
  PackageCheck,
  Send,
  CheckCircle2,
  Phone,
  Truck,
  Navigation,
  MessageCircle,
  Search,
  Radio,
  Square,
} from "lucide-react";

const DeliveryTrackingMap = dynamic(
  () => import("@/components/maps/DeliveryTrackingMap"),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-72 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-center text-xs text-slate-500">
        Cargando mapa real OpenStreetMap...
      </div>
    ),
  }
);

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
  const [storeSettings, setStoreSettings] = useState<StoreSettings>(DEFAULT_STORE_SETTINGS);
  const [isSharingGps, setIsSharingGps] = useState(false);
  const [gpsStatusMsg, setGpsStatusMsg] = useState<string | null>(null);
  const [liveDriverCoords, setLiveDriverCoords] = useState<{
    orderId: string;
    lat: number;
    lng: number;
    updatedAt: string;
  } | null>(null);

  const watchIdRef = useRef<number | null>(null);
  const watchSessionRef = useRef<number>(0);
  const lastSentAtRef = useRef<number>(0);
  const isMountedRef = useRef(true);

  const stopGpsWatch = () => {
    watchSessionRef.current += 1;
    if (
      watchIdRef.current !== null &&
      typeof navigator !== "undefined" &&
      navigator.geolocation
    ) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setIsSharingGps(false);
  };

  useEffect(() => {
    isMountedRef.current = true;
    getStoreSettings().then((cfg) => {
      if (isMountedRef.current) setStoreSettings(cfg);
    });
    return () => {
      isMountedRef.current = false;
      if (
        watchIdRef.current !== null &&
        typeof navigator !== "undefined" &&
        navigator.geolocation
      ) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
  }, []);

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
  const activeOrderId = activeOrder?.id || null;
  const activeOrderStatus = activeOrder?.status || null;

  useEffect(() => {
    // Detener watch si cambia el pedido o deja de estar en ruta
    stopGpsWatch();
    setGpsStatusMsg(null);
  }, [activeOrderId, activeOrderStatus]);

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

  const handleToggleGpsSharing = () => {
    if (isSharingGps) {
      stopGpsWatch();
      setGpsStatusMsg("Transmisión GPS detenida.");
      return;
    }

    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGpsStatusMsg("Tu navegador no soporta geolocalización GPS.");
      return;
    }

    const targetOrderId = activeOrder.id;
    const sessionId = ++watchSessionRef.current;
    lastSentAtRef.current = 0;
    setIsSharingGps(true);
    setGpsStatusMsg("Obteniendo señal GPS...");

    watchIdRef.current = navigator.geolocation.watchPosition(
      async (pos) => {
        if (!isMountedRef.current || watchSessionRef.current !== sessionId) return;
        const now = Date.now();
        // Throttle de 10 segundos para ahorrar batería y peticiones
        if (now - lastSentAtRef.current < 10000) return;
        lastSentAtRef.current = now;

        const lat = Math.round(pos.coords.latitude * 1000000) / 1000000;
        const lng = Math.round(pos.coords.longitude * 1000000) / 1000000;

        const res = await updateDriverLocation(targetOrderId, lat, lng);
        if (!isMountedRef.current || watchSessionRef.current !== sessionId) return;

        if (!res.success) {
          setGpsStatusMsg(res.error || "No se pudo enviar ubicación GPS.");
          stopGpsWatch();
          return;
        }

        setLiveDriverCoords({
          orderId: targetOrderId,
          lat: res.driverLat ?? lat,
          lng: res.driverLng ?? lng,
          updatedAt: res.updatedAt || new Date().toISOString(),
        });
        setGpsStatusMsg("GPS en vivo transmitiendo correctamente.");
      },
      () => {
        if (!isMountedRef.current || watchSessionRef.current !== sessionId) return;
        setGpsStatusMsg("Permiso de ubicación denegado o señal GPS no disponible.");
        stopGpsWatch();
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 5000 }
    );
  };

  const effectiveDriverLat =
    liveDriverCoords?.orderId === activeOrder.id
      ? liveDriverCoords.lat
      : delivery?.driver_lat ?? null;
  const effectiveDriverLng =
    liveDriverCoords?.orderId === activeOrder.id
      ? liveDriverCoords.lng
      : delivery?.driver_lng ?? null;
  const effectiveDriverUpdatedAt =
    liveDriverCoords?.orderId === activeOrder.id
      ? liveDriverCoords.updatedAt
      : delivery?.driver_location_updated_at ?? null;

  const steps: { status: OrderStatus; title: string; desc: string; icon: React.ElementType }[] = [
    {
      status: "pending",
      title: "1. Orden Recibida",
      desc: `Registrada en el sistema de ${storeSettings.business_name}`,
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
        <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2 text-xs w-full sm:w-auto min-w-0">
          <span className="text-slate-500 font-semibold flex-shrink-0">Órdenes activas:</span>
          <select
            value={activeOrder.id}
            onChange={(e) => {
              const selected = orders.find((o) => o.id === e.target.value);
              if (selected) onSelectOrder(selected);
            }}
            className="w-full sm:max-w-xs truncate bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-2 sm:py-1 text-xs text-slate-800 font-mono focus:outline-none focus:ring-1 focus:ring-purple-500"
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
                        className="w-10 h-10 sm:w-9 sm:h-9 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 transition-colors shadow-sm flex items-center justify-center"
                        title="Llamar al motorizado"
                        aria-label="Llamar al motorizado"
                      >
                        <Phone className="w-4 h-4 text-blue-600" />
                      </a>
                      <a
                        href={`https://wa.me/${waNumber}?text=${encodeURIComponent(
                          `Hola ${delivery.driver.full_name}, consulto por el pedido ${activeOrder.order_number}`
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-10 h-10 sm:w-9 sm:h-9 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 transition-colors shadow-sm flex items-center justify-center"
                        title="Enviar WhatsApp"
                        aria-label="Enviar WhatsApp al motorizado"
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

        {/* Right: Real OpenStreetMap & Live Driver GPS */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
            <div className="p-3.5 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
                <Navigation className="w-4 h-4 text-purple-600" />
                <span>Mapa GPS en Vivo (OpenStreetMap)</span>
              </div>

              {activeOrder.status === "in_transit" && (
                <button
                  type="button"
                  onClick={handleToggleGpsSharing}
                  className={`inline-flex items-center justify-center gap-1.5 px-4 py-2.5 sm:py-1.5 min-h-[42px] sm:min-h-0 rounded-xl sm:rounded-lg text-xs font-bold border shadow-sm transition-colors w-full sm:w-auto ${
                    isSharingGps
                      ? "bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200"
                      : "bg-purple-600 hover:bg-purple-700 text-white border-purple-600"
                  }`}
                >
                  {isSharingGps ? (
                    <>
                      <Square className="w-3 h-3 fill-current" />
                      <span>Detener GPS</span>
                    </>
                  ) : (
                    <>
                      <Radio className="w-3.5 h-3.5" />
                      <span>Compartir mi GPS</span>
                    </>
                  )}
                </button>
              )}
            </div>

            <div className="p-4 space-y-3">
              {gpsStatusMsg && (
                <p className="text-xs font-semibold text-purple-800 bg-purple-50 border border-purple-200 rounded-lg px-3 py-1.5">
                  {gpsStatusMsg}
                </p>
              )}

              <DeliveryTrackingMap
                storeLat={storeSettings.store_lat}
                storeLng={storeSettings.store_lng}
                storeName={storeSettings.business_name}
                destinationLat={delivery?.latitude ?? null}
                destinationLng={delivery?.longitude ?? null}
                destinationLabel={delivery?.delivery_address || "Destino"}
                driverLat={effectiveDriverLat}
                driverLng={effectiveDriverLng}
                driverName={delivery?.driver?.full_name || null}
                driverUpdatedAt={effectiveDriverUpdatedAt}
                status={activeOrder.status}
                heightClassName="h-72"
              />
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
