"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
  FileText,
  Flame,
  Loader2,
  MapPin,
  Package,
  Printer,
  RefreshCw,
  RotateCcw,
  ShoppingBag,
  Truck,
  X,
  AlertCircle,
} from "lucide-react";
import { getCurrentUserProfile } from "@/lib/services/auth-service";
import {
  DEFAULT_STORE_SETTINGS,
  getStoreSettings,
} from "@/lib/services/settings-service";
import {
  ClientOrderRecord,
  REPEAT_ORDER_STORAGE_KEY,
  RepeatOrderPayloadItem,
  getMyOrders,
  refreshMyOrderDelivery,
} from "@/lib/services/client-orders-service";
import type { OrderStatus, PaymentMethod, Profile, StoreSettings } from "@/types";
import { formatCurrency, formatDatePeru } from "@/lib/utils";

const DeliveryTrackingMap = dynamic(
  () => import("@/components/maps/DeliveryTrackingMap"),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-72 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-center text-xs text-slate-500">
        Cargando mapa de seguimiento en vivo...
      </div>
    ),
  }
);

type FilterTab = "all" | "active" | "delivered" | "cancelled";

const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  cash: "Contraentrega (Efectivo)",
  yape: "Yape",
  plin: "Plin",
  card: "POS Tarjeta",
  bank_transfer: "Transferencia Bancaria",
  credit_30_days: "Crédito 30 días",
};

function getEffectiveStatus(order: ClientOrderRecord): OrderStatus {
  if (order.delivery?.status) {
    return order.delivery.status;
  }
  return order.status;
}

function getStatusBadge(status: OrderStatus): {
  label: string;
  className: string;
} {
  switch (status) {
    case "pending":
      return {
        label: "Pendiente",
        className: "bg-amber-50 text-amber-800 border-amber-200",
      };
    case "preparing":
      return {
        label: "Preparando Pedido",
        className: "bg-indigo-50 text-indigo-800 border-indigo-200",
      };
    case "in_transit":
      return {
        label: "En Camino (GPS Activo)",
        className: "bg-purple-50 text-purple-800 border-purple-200",
      };
    case "delivered":
      return {
        label: "Entregado",
        className: "bg-emerald-50 text-emerald-800 border-emerald-200",
      };
    case "cancelled":
      return {
        label: "Cancelado",
        className: "bg-rose-50 text-rose-700 border-rose-200",
      };
    default:
      return {
        label: status,
        className: "bg-slate-100 text-slate-700 border-slate-200",
      };
  }
}

const TIMELINE_STEPS: Array<{ key: OrderStatus; label: string }> = [
  { key: "pending", label: "Recibido" },
  { key: "preparing", label: "Preparando" },
  { key: "in_transit", label: "En Camino" },
  { key: "delivered", label: "Entregado" },
];

function getTimelineIndex(status: OrderStatus): number {
  const idx = TIMELINE_STEPS.findIndex((s) => s.key === status);
  return idx >= 0 ? idx : 0;
}

export default function MisPedidosPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [storeSettings, setStoreSettings] = useState<StoreSettings>(DEFAULT_STORE_SETTINGS);
  const [orders, setOrders] = useState<ClientOrderRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [filter, setFilter] = useState<FilterTab>("all");

  // Modal de seguimiento directo (sin código)
  const [trackingOrderId, setTrackingOrderId] = useState<string | null>(null);
  const [isPollingTracking, setIsPollingTracking] = useState(false);

  // Modal de comprobante (Boleta / Factura)
  const [receiptOrder, setReceiptOrder] = useState<ClientOrderRecord | null>(null);

  const loadData = useCallback(async (showSpinner = true) => {
    if (showSpinner) setIsLoading(true);
    else setIsRefreshing(true);
    setErrorMessage(null);

    const [authRes, settingsRes, ordersRes] = await Promise.all([
      getCurrentUserProfile(),
      getStoreSettings(),
      getMyOrders(),
    ]);

    setProfile(authRes.profile);
    setStoreSettings(settingsRes);
    if (ordersRes.error) {
      setErrorMessage(ordersRes.error);
    }
    setOrders(ordersRes.orders);
    setIsLoading(false);
    setIsRefreshing(false);
  }, []);

  useEffect(() => {
    loadData(true);
  }, [loadData]);

  const trackingOrder = useMemo(
    () => orders.find((o) => o.id === trackingOrderId) || null,
    [orders, trackingOrderId]
  );
  const trackingDeliveryStatus = trackingOrder?.delivery?.status ?? null;

  // Cerrar modales con tecla Escape
  useEffect(() => {
    if (!trackingOrderId && !receiptOrder) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (receiptOrder) setReceiptOrder(null);
        else if (trackingOrderId) setTrackingOrderId(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [trackingOrderId, receiptOrder]);

  // Auto-actualización cada 12s mientras el modal de seguimiento está abierto y el pedido sigue activo
  useEffect(() => {
    if (!trackingOrderId) return;
    if (
      !trackingDeliveryStatus ||
      trackingDeliveryStatus === "delivered" ||
      trackingDeliveryStatus === "cancelled"
    ) {
      return;
    }

    let isMounted = true;
    const poll = async () => {
      if (!isMounted) return;
      setIsPollingTracking(true);
      const res = await refreshMyOrderDelivery(trackingOrderId);
      if (!isMounted) return;
      setIsPollingTracking(false);
      if (res.delivery) {
        setOrders((prev) =>
          prev.map((o) =>
            o.id === trackingOrderId
              ? {
                  ...o,
                  status: res.delivery?.status || o.status,
                  delivery: res.delivery,
                }
              : o
          )
        );
      }
    };

    const interval = setInterval(poll, 12000);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [trackingOrderId, trackingDeliveryStatus]);

  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      const eff = getEffectiveStatus(order);
      if (filter === "active") {
        return eff !== "delivered" && eff !== "cancelled";
      }
      if (filter === "delivered") {
        return eff === "delivered";
      }
      if (filter === "cancelled") {
        return eff === "cancelled";
      }
      return true;
    });
  }, [orders, filter]);

  const counts = useMemo(() => {
    let active = 0;
    let delivered = 0;
    let cancelled = 0;
    for (const o of orders) {
      const eff = getEffectiveStatus(o);
      if (eff === "delivered") delivered += 1;
      else if (eff === "cancelled") cancelled += 1;
      else active += 1;
    }
    return { all: orders.length, active, delivered, cancelled };
  }, [orders]);

  const handleRepeatOrder = (order: ClientOrderRecord) => {
    const payload: RepeatOrderPayloadItem[] = order.items
      .filter((item) => item.product_id && item.quantity > 0)
      .map((item) => ({
        productId: item.product_id as string,
        productName: item.product_name,
        quantity: item.quantity,
        unitType: "unit",
      }));

    if (payload.length === 0) return;

    try {
      sessionStorage.setItem(REPEAT_ORDER_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignorar si sessionStorage no está disponible
    }
    router.push("/tienda?repeat=1");
  };

  const canPlaceOrders =
    profile?.role !== "customer" ||
    profile?.can_order === true ||
    storeSettings.require_client_approval === false;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Header B2B Light UI */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30 shadow-sm print:hidden">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/tienda"
              className="flex items-center gap-2 text-slate-900 hover:opacity-90"
            >
              <div className="w-9 h-9 rounded-lg bg-primary text-emerald-400 flex items-center justify-center shadow-sm">
                <Flame className="w-5 h-5" />
              </div>
              <div>
                <span className="font-black text-base tracking-tight block leading-none">
                  {storeSettings.business_name}
                </span>
                <span className="text-[11px] text-slate-500 font-semibold">
                  Portal de Pedidos B2B
                </span>
              </div>
            </Link>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => loadData(false)}
              disabled={isRefreshing || isLoading}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 transition-colors disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin" : ""}`}
              />
              <span className="hidden sm:inline">Actualizar</span>
            </button>
            <Link
              href="/tienda"
              className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-xl text-xs font-bold bg-primary hover:bg-primary-hover text-white shadow-sm transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Volver al Catálogo</span>
              <span className="sm:hidden">Tienda</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6 print:hidden">
        {/* Resumen de Cuenta B2B */}
        {profile && (
          <section className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center flex-shrink-0">
                <Building2 className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-lg font-black text-slate-900">
                    {profile.company_name || profile.full_name}
                  </h1>
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                      canPlaceOrders
                        ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                        : "bg-amber-50 text-amber-800 border-amber-200"
                    }`}
                  >
                    {canPlaceOrders ? (
                      <>
                        <CheckCircle2 className="w-3 h-3" />
                        <span>Habilitado para pedir</span>
                      </>
                    ) : (
                      <>
                        <Clock className="w-3 h-3" />
                        <span>En revisión comercial</span>
                      </>
                    )}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                  {profile.document_number && (
                    <span className="font-mono font-semibold text-slate-700">
                      {(profile.document_type || "DOC").toUpperCase()}:{" "}
                      {profile.document_number}
                    </span>
                  )}
                  {profile.default_address && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-slate-400" />
                      {profile.default_address}
                      {profile.default_district ? ` (${profile.default_district})` : ""}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {profile.credit_enabled && Number(profile.credit_limit) > 0 && (
              <div className="px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center gap-2.5 self-start md:self-auto">
                <CreditCard className="w-5 h-5 text-emerald-700" />
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                    Línea de Crédito 30d
                  </p>
                  <p className="text-sm font-black font-mono text-emerald-900">
                    {formatCurrency(Number(profile.credit_limit))}
                  </p>
                </div>
              </div>
            )}
          </section>
        )}

        {/* Barra de Filtros */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-black text-slate-900">
              Mis Pedidos y Comprobantes
            </h2>
            <p className="text-xs text-slate-500">
              Sigue tus envíos en vivo con un clic — sin ingresar códigos — y descarga tus boletas o facturas.
            </p>
          </div>

          <div className="flex w-full sm:w-auto max-w-full overflow-x-auto p-1 bg-white border border-slate-200 rounded-xl shadow-sm gap-1">
            {(
              [
                { id: "all", label: `Todos (${counts.all})` },
                { id: "active", label: `En Curso (${counts.active})` },
                { id: "delivered", label: `Entregados (${counts.delivered})` },
                { id: "cancelled", label: `Cancelados (${counts.cancelled})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all ${
                  filter === tab.id
                    ? "bg-primary text-white shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Estado de Error */}
        {errorMessage && (
          <div
            role="alert"
            className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-2"
          >
            <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-600" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Contenido Principal */}
        {isLoading ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-12 flex flex-col items-center justify-center gap-3 text-slate-500">
            <Loader2 className="w-7 h-7 animate-spin text-amber-600" />
            <p className="text-sm font-semibold">Cargando tu historial de pedidos...</p>
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center space-y-3">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center">
              <ShoppingBag className="w-7 h-7" />
            </div>
            <h3 className="text-base font-black text-slate-900">
              {orders.length === 0
                ? "Aún no tienes pedidos registrados"
                : "No hay pedidos en esta categoría"}
            </h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Explora nuestro catálogo mayorista y minorista para realizar tu primer pedido con seguimiento GPS y facturación electrónica.
            </p>
            <Link
              href="/tienda"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary hover:bg-primary-hover text-white text-xs font-black shadow-sm transition-colors"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>Ir a la Tienda</span>
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredOrders.map((order) => {
              const effStatus = getEffectiveStatus(order);
              const badge = getStatusBadge(effStatus);
              const canTrackDirectly =
                order.order_type === "delivery" &&
                order.delivery !== null &&
                effStatus !== "cancelled";
              const canRepeat = order.items.some((i) => i.product_id);

              return (
                <article
                  key={order.id}
                  className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden"
                >
                  {/* Card Header */}
                  <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono font-black text-sm text-slate-900">
                        {order.order_number}
                      </span>
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${badge.className}`}
                      >
                        {badge.label}
                      </span>
                      {order.payment_method && (
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-600">
                          {PAYMENT_LABELS[order.payment_method] || order.payment_method}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-4 text-xs">
                      <span className="text-slate-500 font-medium">
                        {formatDatePeru(order.created_at)}
                      </span>
                      <span className="font-mono font-black text-base text-slate-900">
                        {formatCurrency(order.total)}
                      </span>
                    </div>
                  </div>

                  {/* Card Body */}
                  <div className="p-5 grid grid-cols-1 lg:grid-cols-3 gap-5">
                    {/* Lista de productos */}
                    <div className="lg:col-span-2 space-y-2">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                        <Package className="w-3.5 h-3.5 text-amber-600" />
                        <span>Detalle de Productos ({order.items.length})</span>
                      </p>
                      <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl bg-slate-50/50">
                        {order.items.map((item) => (
                          <div
                            key={item.id}
                            className="px-3.5 py-2 flex items-center justify-between text-xs gap-3"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="font-mono font-bold text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded">
                                {item.quantity}x
                              </span>
                              <span className="font-semibold text-slate-800 truncate">
                                {item.product_name}
                              </span>
                            </div>
                            <span className="font-mono font-bold text-slate-900 flex-shrink-0">
                              {formatCurrency(item.subtotal)}
                            </span>
                          </div>
                        ))}
                      </div>
                      {order.delivery_fee > 0 && (
                        <p className="text-[11px] text-slate-500 text-right font-mono">
                          Incluye flete de envío: {formatCurrency(order.delivery_fee)}
                        </p>
                      )}
                    </div>

                    {/* Dirección + Acciones */}
                    <div className="flex flex-col justify-between gap-4 border-t lg:border-t-0 lg:border-l border-slate-200 pt-4 lg:pt-0 lg:pl-5">
                      {order.delivery ? (
                        <div className="space-y-1.5 text-xs">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-amber-600" />
                            <span>Dirección de Entrega</span>
                          </p>
                          <p className="font-bold text-slate-800">
                            {order.delivery.delivery_address}
                          </p>
                          <p className="text-slate-500">
                            Recibe: {order.delivery.recipient_name} ·{" "}
                            <span className="font-mono">{order.delivery.recipient_phone}</span>
                          </p>
                          {order.delivery.delivery_notes && (
                            <p className="text-[11px] text-slate-500 italic">
                              Ref: {order.delivery.delivery_notes}
                            </p>
                          )}
                        </div>
                      ) : (
                        <div className="text-xs text-slate-500">
                          Compra realizada en mostrador POS.
                        </div>
                      )}

                      {/* Acciones rápidas */}
                      <div className="flex flex-col gap-2">
                        {canTrackDirectly && (
                          <button
                            type="button"
                            onClick={() => setTrackingOrderId(order.id)}
                            className="w-full py-2 px-3 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition-colors"
                          >
                            <Truck className="w-3.5 h-3.5" />
                            <span>
                              {effStatus === "delivered"
                                ? "Ver Detalle de Entrega"
                                : "Rastrear en Vivo (Mapa GPS)"}
                            </span>
                          </button>
                        )}

                        {order.receipt && (
                          <button
                            type="button"
                            onClick={() => setReceiptOrder(order)}
                            className="w-full py-2 px-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            <span>
                              Ver {order.receipt.receipt_type === "factura" ? "Factura" : "Boleta"}{" "}
                              ({order.receipt.receipt_number})
                            </span>
                          </button>
                        )}

                        {canRepeat && (
                          <button
                            type="button"
                            onClick={() => handleRepeatOrder(order)}
                            className="w-full py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                          >
                            <RotateCcw className="w-3.5 h-3.5 text-amber-700" />
                            <span>Repetir Pedido en 1 Clic</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* MODAL 1: RASTREO EN VIVO DIRECTO (SIN INGRESAR CÓDIGO) */}
      {trackingOrder && trackingOrder.delivery && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="direct-tracking-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm print:hidden"
        >
          <div className="bg-white border border-slate-200 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[92vh] overflow-hidden flex flex-col">
            <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-purple-100 text-purple-700 border border-purple-200 flex items-center justify-center">
                  <Truck className="w-4 h-4" />
                </div>
                <div>
                  <h3
                    id="direct-tracking-title"
                    className="text-sm font-black text-slate-900"
                  >
                    Seguimiento en Vivo — {trackingOrder.order_number}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {trackingOrder.delivery.status === "in_transit"
                      ? isPollingTracking
                        ? "Actualizando ubicación del repartidor..."
                        : "GPS en vivo · se actualiza automáticamente cada 12 s"
                      : trackingOrder.delivery.delivery_address}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setTrackingOrderId(null)}
                aria-label="Cerrar seguimiento en vivo"
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/70"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              {/* Timeline de estados */}
              <div className="grid grid-cols-4 gap-2">
                {TIMELINE_STEPS.map((step, idx) => {
                  const currentIdx = getTimelineIndex(
                    trackingOrder.delivery!.status
                  );
                  const isDone = idx <= currentIdx;
                  return (
                    <div key={step.key} className="text-center space-y-1">
                      <div
                        className={`h-2 rounded-full transition-colors ${
                          isDone ? "bg-emerald-600" : "bg-zinc-200"
                        }`}
                      />
                      <span
                        className={`text-[10px] font-bold block ${
                          isDone ? "text-slate-900" : "text-slate-400"
                        }`}
                      >
                        {step.label}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Mapa Leaflet/OSM */}
              <DeliveryTrackingMap
                storeLat={storeSettings.store_lat}
                storeLng={storeSettings.store_lng}
                storeName={storeSettings.business_name}
                destinationLat={trackingOrder.delivery.latitude}
                destinationLng={trackingOrder.delivery.longitude}
                destinationLabel={trackingOrder.delivery.delivery_address}
                driverLat={
                  trackingOrder.delivery.status === "in_transit"
                    ? trackingOrder.delivery.driver_lat
                    : null
                }
                driverLng={
                  trackingOrder.delivery.status === "in_transit"
                    ? trackingOrder.delivery.driver_lng
                    : null
                }
                driverName="Motorizado StarWaska"
                driverUpdatedAt={
                  trackingOrder.delivery.status === "in_transit"
                    ? trackingOrder.delivery.driver_location_updated_at
                    : null
                }
                status={trackingOrder.delivery.status}
                heightClassName="h-72"
              />

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2">
                <span>
                  Destino:{" "}
                  <strong className="text-slate-900">
                    {trackingOrder.delivery.delivery_address}
                  </strong>
                </span>
                {trackingOrder.delivery.delivered_at && (
                  <span className="text-emerald-700 font-bold">
                    Entregado: {formatDatePeru(trackingOrder.delivery.delivered_at)}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: VISOR E IMPRESIÓN DE BOLETA / FACTURA */}
      {receiptOrder && receiptOrder.receipt && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="client-receipt-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm print:static print:bg-white print:p-0"
        >
          <div className="bg-white border border-slate-200 rounded-2xl shadow-2xl w-full max-w-md max-h-[92vh] overflow-hidden flex flex-col print:shadow-none print:border-0 print:max-w-none print:max-h-none print:overflow-visible">
            <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between print:hidden">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-emerald-600" />
                <h3
                  id="client-receipt-title"
                  className="text-sm font-black text-slate-900"
                >
                  Comprobante Electrónico
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setReceiptOrder(null)}
                aria-label="Cerrar comprobante"
                className="p-1 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/70"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Área imprimible */}
            <div className="p-6 overflow-y-auto print:overflow-visible font-mono text-xs text-slate-900 space-y-3">
              <div className="text-center pb-3 border-b border-dashed border-slate-300 space-y-1">
                <p className="font-sans font-black text-base uppercase">
                  {storeSettings.business_name}
                </p>
                <p className="text-[10px] text-slate-600 font-bold uppercase">
                  {storeSettings.legal_name}
                </p>
                {storeSettings.ruc && (
                  <p className="text-[11px] text-slate-600">RUC: {storeSettings.ruc}</p>
                )}
                <p className="text-[10px] text-slate-500">
                  {storeSettings.address}
                  {storeSettings.city ? ` - ${storeSettings.city}` : ""}
                </p>
              </div>

              <div className="pb-3 border-b border-dashed border-slate-300 space-y-1 text-[11px]">
                <div className="flex justify-between font-bold text-slate-900">
                  <span>
                    {receiptOrder.receipt.receipt_type === "factura"
                      ? "FACTURA ELECTRÓNICA"
                      : "BOLETA DE VENTA"}
                  </span>
                  <span>{receiptOrder.receipt.receipt_number}</span>
                </div>
                <div className="flex justify-between">
                  <span>ORDEN:</span>
                  <span>{receiptOrder.order_number}</span>
                </div>
                <div className="flex justify-between">
                  <span>EMISIÓN:</span>
                  <span>{formatDatePeru(receiptOrder.receipt.issued_at)}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>CLIENTE:</span>
                  <span className="text-right font-bold">
                    {receiptOrder.receipt.customer_name || profile?.full_name || "Cliente"}
                  </span>
                </div>
                {receiptOrder.receipt.customer_doc && (
                  <div className="flex justify-between">
                    <span>DOC / RUC:</span>
                    <span>{receiptOrder.receipt.customer_doc}</span>
                  </div>
                )}
              </div>

              <div className="pb-3 border-b border-dashed border-slate-300 space-y-1.5">
                {receiptOrder.items.map((item) => (
                  <div key={item.id} className="flex justify-between gap-2 text-[11px]">
                    <span className="truncate">
                      {item.quantity} x {item.product_name}
                    </span>
                    <span className="font-bold flex-shrink-0">
                      {formatCurrency(item.subtotal)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="space-y-1 text-[11px]">
                <div className="flex justify-between">
                  <span>SUBTOTAL:</span>
                  <span>{formatCurrency(receiptOrder.subtotal)}</span>
                </div>
                {receiptOrder.delivery_fee > 0 && (
                  <div className="flex justify-between">
                    <span>DELIVERY / FLETE:</span>
                    <span>{formatCurrency(receiptOrder.delivery_fee)}</span>
                  </div>
                )}
                <div className="flex justify-between text-sm font-black pt-1.5 border-t border-slate-300">
                  <span>TOTAL:</span>
                  <span>{formatCurrency(receiptOrder.total)}</span>
                </div>
              </div>
            </div>

            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center gap-2 print:hidden">
              <button
                type="button"
                onClick={() => window.print()}
                className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center justify-center gap-1.5 shadow-sm"
              >
                <Printer className="w-4 h-4" />
                <span>Imprimir / Guardar PDF</span>
              </button>
              <button
                type="button"
                onClick={() => setReceiptOrder(null)}
                className="py-2.5 px-4 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-bold"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
