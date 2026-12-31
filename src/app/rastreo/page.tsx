"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import type { OrderStatus, PublicOrderTracking, StoreSettings } from "@/types";
import { getPublicOrderTracking } from "@/lib/services/delivery-service";
import { DEFAULT_STORE_SETTINGS, getStoreSettings } from "@/lib/services/settings-service";
import { formatPaymentMethodLabel } from "@/lib/services/reporting-service";
import { formatCurrency, formatDatePeru } from "@/lib/utils";
import {
  Flame,
  ArrowLeft,
  Search,
  Clock,
  PackageCheck,
  Send,
  CheckCircle2,
  XCircle,
  MapPin,
  Truck,
  MessageCircle,
  RefreshCw,
  ShieldCheck,
  AlertCircle,
  Loader2,
} from "lucide-react";

const DeliveryTrackingMap = dynamic(
  () => import("@/components/maps/DeliveryTrackingMap"),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-80 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-center text-sm text-slate-500">
        Cargando mapa en vivo OpenStreetMap...
      </div>
    ),
  }
);

const POLL_INTERVAL_MS = 12000;

const STEPS: Array<{
  status: OrderStatus;
  title: string;
  desc: string;
  icon: React.ElementType;
}> = [
  {
    status: "pending",
    title: "1. Pedido Recibido",
    desc: "Tu orden ingresó al sistema y está pendiente de preparación.",
    icon: Clock,
  },
  {
    status: "preparing",
    title: "2. En Preparación",
    desc: "Estamos alistando y empacando tus productos en tienda.",
    icon: PackageCheck,
  },
  {
    status: "in_transit",
    title: "3. Motorizado en Ruta",
    desc: "Tu pedido está en camino hacia tu domicilio.",
    icon: Send,
  },
  {
    status: "delivered",
    title: "4. Entregado",
    desc: "Pedido entregado con éxito en el destino.",
    icon: CheckCircle2,
  },
];

function getStepIndex(status: OrderStatus): number {
  switch (status) {
    case "pending":
      return 0;
    case "preparing":
      return 1;
    case "in_transit":
      return 2;
    case "delivered":
      return 3;
    case "cancelled":
      return -1;
    default:
      return -1;
  }
}

export default function PublicTrackingPage() {
  const [storeSettings, setStoreSettings] = useState<StoreSettings>(DEFAULT_STORE_SETTINGS);
  const [orderCode, setOrderCode] = useState("");
  const [phoneLast4, setPhoneLast4] = useState("");
  const [activeQuery, setActiveQuery] = useState<{ code: string; last4: string } | null>(null);

  const [tracking, setTracking] = useState<PublicOrderTracking | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isPolling, setIsPolling] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isMountedRef = useRef(true);
  const requestIdRef = useRef(0);

  useEffect(() => {
    isMountedRef.current = true;

    getStoreSettings().then((cfg) => {
      if (isMountedRef.current) setStoreSettings(cfg);
    });

    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const prefillCode = params.get("code")?.trim();
      if (prefillCode) {
        setOrderCode(prefillCode);
      }
    }

    return () => {
      isMountedRef.current = false;
      requestIdRef.current += 1;
    };
  }, []);

  const executeLookup = useCallback(
    async (code: string, last4: string, silent = false) => {
      const reqId = ++requestIdRef.current;
      if (silent) {
        setIsPolling(true);
      } else {
        setIsLoading(true);
        setErrorMessage(null);
      }

      const res = await getPublicOrderTracking(code, last4);
      if (!isMountedRef.current || requestIdRef.current !== reqId) return;

      setIsLoading(false);
      setIsPolling(false);

      if (!res.found || !res.tracking) {
        if (!silent) {
          setTracking(null);
          setActiveQuery(null);
          setErrorMessage(res.error || "No se encontró un pedido con esos datos.");
        }
        return;
      }

      setTracking(res.tracking);
      if (!silent) {
        setActiveQuery({ code, last4 });
      }
      setErrorMessage(null);
    },
    []
  );

  // Actualización automática cada 12s mientras el pedido esté activo (sin reiniciar timer en cada poll)
  const activeCode = activeQuery?.code || null;
  const activeLast4 = activeQuery?.last4 || null;
  const trackingStatus = tracking?.status || null;

  useEffect(() => {
    if (!activeCode || !activeLast4 || !trackingStatus) return;
    if (trackingStatus === "delivered" || trackingStatus === "cancelled") return;

    const timer = setInterval(() => {
      executeLookup(activeCode, activeLast4, true);
    }, POLL_INTERVAL_MS);

    return () => clearInterval(timer);
  }, [activeCode, activeLast4, trackingStatus, executeLookup]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return;
    executeLookup(orderCode, phoneLast4, false);
  };

  const currentStep = tracking ? getStepIndex(tracking.status) : -1;

  const storeWhatsAppDigits = (tracking?.store.whatsapp || storeSettings.whatsapp || "").replace(
    /\D/g,
    ""
  );
  const waHref =
    storeWhatsAppDigits.length >= 9
      ? `https://wa.me/${
          storeWhatsAppDigits.startsWith("51") && storeWhatsAppDigits.length >= 11
            ? storeWhatsAppDigits
            : `51${storeWhatsAppDigits}`
        }?text=${encodeURIComponent(
          `Hola ${tracking?.store.business_name || storeSettings.business_name}, consulto por mi pedido ${
            tracking?.order_number || orderCode
          }`
        )}`
      : null;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Header Público B2B Light UI */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30 shadow-sm">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link href="/tienda" className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-primary text-emerald-400 flex items-center justify-center shadow-sm flex-shrink-0">
              <Flame className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <span className="font-black text-slate-900 text-base tracking-tight block truncate">
                {storeSettings.business_name}
              </span>
              <span className="text-xs text-slate-500 font-medium block truncate">
                Seguimiento de Pedido en Vivo
              </span>
            </div>
          </Link>

          <Link
            href="/tienda"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs sm:text-sm font-bold shadow-sm transition-colors flex-shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Volver a la Tienda</span>
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* Buscador Privado (Código + Últimos 4 dígitos del teléfono) */}
        <section className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                Rastrea tu Pedido en Tiempo Real
              </h1>
              <p className="text-sm text-slate-600 mt-0.5">
                Ingresa el código de tu orden y los últimos 4 dígitos del celular con el que hiciste el pedido.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>Consulta Privada</span>
            </span>
          </div>

          <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-6">
              <label htmlFor="track-code" className="text-xs font-bold text-slate-700 block mb-1">
                Código de Pedido *
              </label>
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  id="track-code"
                  type="text"
                  required
                  value={orderCode}
                  onChange={(e) => setOrderCode(e.target.value)}
                  placeholder="Ej. ORD-20261207-D00001 o SIM-DEL-003"
                  className="w-full pl-9 pr-3 py-2.5 text-sm font-mono uppercase bg-white border border-slate-300 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-zinc-900/20 focus:border-zinc-900"
                />
              </div>
            </div>

            <div className="sm:col-span-3">
              <label htmlFor="track-phone4" className="text-xs font-bold text-slate-700 block mb-1">
                Últimos 4 dígitos de tu celular *
              </label>
              <input
                id="track-phone4"
                type="text"
                inputMode="numeric"
                required
                maxLength={4}
                value={phoneLast4}
                onChange={(e) => setPhoneLast4(e.target.value.replace(/\D/g, "").slice(0, 4))}
                placeholder="Ej. 7766"
                className="w-full px-3.5 py-2.5 text-sm font-mono tracking-widest bg-white border border-slate-300 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-zinc-900/20 focus:border-zinc-900"
              />
            </div>

            <div className="sm:col-span-3">
              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold flex items-center justify-center gap-2 shadow-sm transition-colors disabled:opacity-50"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Buscando...</span>
                  </>
                ) : (
                  <>
                    <Search className="w-4 h-4 text-emerald-400" />
                    <span>Rastrear Pedido</span>
                  </>
                )}
              </button>
            </div>
          </form>

          {errorMessage && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-bold flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-600" />
              <span>{errorMessage}</span>
            </div>
          )}
        </section>

        {/* Resultado del Rastreo */}
        {tracking && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Izquierda (5 cols): Estado, Stepper y Resumen */}
            <div className="lg:col-span-5 space-y-6">
              <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-5">
                <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-100">
                  <div>
                    <span className="text-xs font-bold uppercase text-slate-500 block">
                      Pedido de {tracking.recipient_first_name}
                    </span>
                    <h2 className="text-xl font-black font-mono text-slate-900">
                      {tracking.order_number}
                    </h2>
                    <span className="text-xs text-slate-500 font-mono">
                      Registrado: {formatDatePeru(tracking.created_at)}
                    </span>
                  </div>

                  <span
                    className={`px-3 py-1 rounded-full text-xs font-bold uppercase border flex-shrink-0 ${
                      tracking.status === "cancelled"
                        ? "bg-rose-50 text-rose-700 border-rose-200"
                        : tracking.status === "delivered"
                        ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                        : tracking.status === "in_transit"
                        ? "bg-purple-50 text-purple-800 border-purple-200"
                        : tracking.status === "preparing"
                        ? "bg-blue-50 text-blue-800 border-blue-200"
                        : "bg-amber-50 text-amber-800 border-amber-200"
                    }`}
                  >
                    {tracking.status === "cancelled"
                      ? "Cancelado"
                      : tracking.status === "delivered"
                      ? "Entregado"
                      : tracking.status === "in_transit"
                      ? "En Ruta"
                      : tracking.status === "preparing"
                      ? "Preparando"
                      : "Pendiente"}
                  </span>
                </div>

                {tracking.status === "cancelled" ? (
                  <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-3 text-rose-800">
                    <XCircle className="w-5 h-5 text-rose-600 flex-shrink-0 mt-0.5" />
                    <div className="text-sm">
                      <p className="font-bold">Este pedido fue cancelado.</p>
                      <p className="text-xs text-rose-700 mt-0.5">
                        Si tienes alguna consulta, contáctanos por WhatsApp.
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="relative pl-7 space-y-6 before:absolute before:left-3 before:top-3 before:bottom-3 before:w-0.5 before:bg-slate-200">
                    {STEPS.map((step, idx) => {
                      const Icon = step.icon;
                      const isPassed = idx <= currentStep;
                      const isCurrent = idx === currentStep;
                      return (
                        <div key={step.status} className="relative flex items-start gap-3">
                          <div
                            className={`absolute -left-7 w-6 h-6 rounded-full flex items-center justify-center shadow-sm ${
                              isCurrent
                                ? "bg-purple-600 text-white ring-4 ring-purple-100"
                                : isPassed
                                ? "bg-emerald-600 text-white"
                                : "bg-slate-100 text-slate-400 border border-slate-300"
                            }`}
                          >
                            {isPassed && !isCurrent ? (
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            ) : (
                              <Icon className="w-3.5 h-3.5" />
                            )}
                          </div>
                          <div>
                            <h3
                              className={`text-sm font-bold ${
                                isCurrent
                                  ? "text-purple-800 font-black"
                                  : isPassed
                                  ? "text-slate-900"
                                  : "text-slate-400"
                              }`}
                            >
                              {step.title}
                            </h3>
                            <p className="text-xs text-slate-500 mt-0.5">{step.desc}</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {tracking.driver_first_name && tracking.status !== "cancelled" && (
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-purple-100 text-purple-800 border border-purple-200 flex items-center justify-center flex-shrink-0">
                      <Truck className="w-4 h-4" />
                    </div>
                    <div className="text-sm">
                      <span className="text-xs text-slate-500 font-bold uppercase block">
                        Repartidor Asignado
                      </span>
                      <span className="font-bold text-slate-900">{tracking.driver_first_name}</span>
                    </div>
                  </div>
                )}

                {waHref && (
                  <a
                    href={waHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold flex items-center justify-center gap-2 shadow-sm transition-colors"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>Contactar a {tracking.store.business_name} por WhatsApp</span>
                  </a>
                )}
              </div>

              {/* Resumen de Productos */}
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3 text-sm">
                <h3 className="font-black text-slate-900 text-sm uppercase tracking-wider">
                  Detalle del Pedido
                </h3>
                <div className="divide-y divide-slate-100">
                  {tracking.items.map((item, idx) => (
                    <div key={`${item.product_name}-${idx}`} className="py-2 flex justify-between gap-2">
                      <span className="text-slate-700">
                        <strong className="font-mono text-slate-900">{item.quantity}x</strong>{" "}
                        {item.product_name}
                      </span>
                      <span className="font-mono font-bold text-slate-900 whitespace-nowrap">
                        {formatCurrency(item.subtotal)}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="pt-2 border-t border-slate-200 space-y-1 text-xs">
                  <div className="flex justify-between text-slate-600">
                    <span>Subtotal:</span>
                    <span className="font-mono">{formatCurrency(tracking.subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Delivery:</span>
                    <span className="font-mono">
                      {tracking.delivery_fee === 0
                        ? "GRATIS"
                        : formatCurrency(tracking.delivery_fee)}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm font-black text-slate-900 pt-1">
                    <span>Total ({formatPaymentMethodLabel(tracking.payment_method)}):</span>
                    <span className="font-mono text-amber-700">
                      {formatCurrency(tracking.total)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Derecha (7 cols): Mapa Real OpenStreetMap en Vivo */}
            <div className="lg:col-span-7 bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4 h-fit">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <div>
                  <h2 className="text-base sm:text-lg font-black text-slate-900 flex items-center gap-2">
                    <MapPin className="w-5 h-5 text-amber-600" />
                    <span>Mapa de Seguimiento en Vivo</span>
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Destino: {tracking.delivery_address}
                  </p>
                </div>

                {activeQuery &&
                  tracking.status !== "delivered" &&
                  tracking.status !== "cancelled" && (
                    <button
                      type="button"
                      onClick={() => executeLookup(activeQuery.code, activeQuery.last4, true)}
                      disabled={isPolling}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isPolling ? "animate-spin" : ""}`} />
                      <span>Actualizar ahora</span>
                    </button>
                  )}
              </div>

              <DeliveryTrackingMap
                storeLat={tracking.store.store_lat}
                storeLng={tracking.store.store_lng}
                storeName={tracking.store.business_name}
                destinationLat={tracking.destination_lat}
                destinationLng={tracking.destination_lng}
                destinationLabel={tracking.delivery_address}
                driverLat={tracking.driver_lat}
                driverLng={tracking.driver_lng}
                driverName={tracking.driver_first_name}
                driverUpdatedAt={tracking.driver_location_updated_at}
                status={tracking.status}
                heightClassName="h-64 sm:h-96"
              />

              {tracking.status === "in_transit" && !tracking.driver_lat && (
                <p className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5">
                  Tu pedido ya salió en ruta. En cuanto el motorizado active su GPS, verás su ubicación moviéndose en tiempo real aquí.
                </p>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
