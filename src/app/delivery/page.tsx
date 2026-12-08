"use client";

import { useState, useMemo, useEffect, useRef } from "react";
import { Order, OrderStatus } from "@/types";
import {
  ActiveDriver,
  activeDriverToProfile,
  getActiveDeliveryOrders,
  getActiveDriversFromDb,
  updateDeliveryStatusInDb,
} from "@/lib/services/delivery-service";
import { DeliveryHeader } from "@/components/delivery/DeliveryHeader";
import { DeliveryCard } from "@/components/delivery/DeliveryCard";
import { AssignDriverModal } from "@/components/delivery/AssignDriverModal";
import { LiveTrackingView } from "@/components/delivery/LiveTrackingView";
import { CheckCircle2, Truck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

import { AdminLayoutShell } from "@/components/navigation/AdminLayoutShell";

export default function DeliveryPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [drivers, setDrivers] = useState<ActiveDriver[]>([]);
  const [activeTab, setActiveTab] = useState<"panel" | "tracking">("panel");
  const [selectedStatus, setSelectedStatus] = useState<OrderStatus | "all">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const isUpdatingRef = useRef(false);

  useEffect(() => {
    let isMounted = true;
    async function loadOrdersAndDrivers() {
      const [activeOrders, activeDrivers] = await Promise.all([
        getActiveDeliveryOrders(),
        getActiveDriversFromDb(),
      ]);
      if (!isMounted) return;
      setOrders(activeOrders);
      setDrivers(activeDrivers);
    }
    loadOrdersAndDrivers();

    // Suscripción Realtime a cambios en tablas 'deliveries' y 'orders'
    try {
      const supabase = createClient();
      const channel = supabase
        .channel('realtime:deliveries')
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'deliveries' },
          () => {
            loadOrdersAndDrivers();
          }
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'orders' },
          () => {
            loadOrdersAndDrivers();
          }
        )
        .subscribe();

      return () => {
        isMounted = false;
        supabase.removeChannel(channel);
      };
    } catch (err) {
      console.warn('Realtime subscription no disponible:', err);
      return () => {
        isMounted = false;
      };
    }
  }, []);

  const [targetOrderForDriver, setTargetOrderForDriver] = useState<Order | null>(null);
  const [selectedOrderForTracking, setSelectedOrderForTracking] = useState<Order | null>(null);
  const [notification, setNotification] = useState<string | null>(null);

  const triggerToast = (msg: string) => {
    setNotification(msg);
    setTimeout(() => {
      setNotification((curr) => (curr === msg ? null : curr));
    }, 3000);
  };

  // Orders counts
  const ordersCounts = useMemo(() => {
    return {
      all: orders.length,
      pending: orders.filter((o) => o.status === "pending").length,
      preparing: orders.filter((o) => o.status === "preparing").length,
      in_transit: orders.filter((o) => o.status === "in_transit").length,
      delivered: orders.filter((o) => o.status === "delivered").length,
    };
  }, [orders]);

  // Filtered orders for panel
  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      const matchStatus = selectedStatus === "all" ? true : o.status === selectedStatus;
      const matchSearch = searchQuery.trim()
        ? o.order_number.toLowerCase().includes(searchQuery.toLowerCase()) ||
          (o.delivery?.recipient_name && o.delivery.recipient_name.toLowerCase().includes(searchQuery.toLowerCase())) ||
          (o.delivery?.delivery_address && o.delivery.delivery_address.toLowerCase().includes(searchQuery.toLowerCase()))
        : true;
      return matchStatus && matchSearch;
    });
  }, [orders, selectedStatus, searchQuery]);

  // Advance delivery status via atomic RPC update_delivery_status
  const handleAdvanceStatus = async (order: Order, nextStatus: OrderStatus) => {
    if (isUpdatingRef.current) return;
    isUpdatingRef.current = true;

    try {
      const result = await updateDeliveryStatusInDb(order.id, nextStatus);

      if (!result.success) {
        triggerToast(`Error al actualizar ${order.order_number}: ${result.error || "Operación rechazada."}`);
        return;
      }

      const updatedAt = result.updatedAt || new Date().toISOString();

      setOrders((prev) =>
        prev.map((o) => {
          if (o.id === order.id) {
            const updatedDelivery = o.delivery ? { ...o.delivery, status: nextStatus } : undefined;
            return {
              ...o,
              status: nextStatus,
              delivery: updatedDelivery,
              updated_at: updatedAt,
            };
          }
          return o;
        })
      );

      setSelectedOrderForTracking((prev) => {
        if (prev && prev.id === order.id) {
          return {
            ...prev,
            status: nextStatus,
            delivery: prev.delivery ? { ...prev.delivery, status: nextStatus } : undefined,
            updated_at: updatedAt,
          };
        }
        return prev;
      });

      if (selectedStatus === order.status) {
        setSelectedStatus(nextStatus);
      }

      const statusNames: Record<OrderStatus, string> = {
        pending: "Pendiente",
        preparing: "En Preparación",
        in_transit: "En Ruta",
        delivered: "Entregado en Destino",
        cancelled: "Cancelado (stock revertido)",
      };

      triggerToast(`Orden ${order.order_number} actualizada a: "${statusNames[nextStatus]}".`);
    } finally {
      isUpdatingRef.current = false;
    }
  };

  // Assign real driver from public.profiles via atomic RPC
  const handleAssignDriver = async (order: Order, driver: ActiveDriver) => {
    if (isUpdatingRef.current) return;
    isUpdatingRef.current = true;

    try {
      const result = await updateDeliveryStatusInDb(order.id, order.status, driver.id);

      if (!result.success) {
        triggerToast(`Error al asignar repartidor: ${result.error || "No se pudo completar la asignación."}`);
        return;
      }

      const driverProfile = activeDriverToProfile(driver);
      const nowIso = result.updatedAt || new Date().toISOString();

      setOrders((prev) =>
        prev.map((o) => {
          if (o.id === order.id && o.delivery) {
            return {
              ...o,
              delivery: {
                ...o.delivery,
                driver_id: driver.id,
                driver: driverProfile,
                assigned_at: nowIso,
              },
            };
          }
          return o;
        })
      );

      setTargetOrderForDriver(null);
      triggerToast(`Motorizado ${driver.full_name} asignado a la orden ${order.order_number}.`);

      const refreshedDrivers = await getActiveDriversFromDb();
      setDrivers(refreshedDrivers);
    } finally {
      isUpdatingRef.current = false;
    }
  };

  // Open live tracker for a specific order
  const handleTrackOrder = (order: Order) => {
    setSelectedOrderForTracking(order);
    setActiveTab("tracking");
  };

  return (
    <AdminLayoutShell activeDeliveriesCount={ordersCounts.pending + ordersCounts.preparing + ordersCounts.in_transit}>
      {/* Toast Notification */}
      {notification && (
        <div
          role="alert"
          className="fixed top-5 left-1/2 -translate-x-1/2 z-[60] bg-slate-900 text-white px-4 py-2.5 rounded-xl text-xs font-bold shadow-xl flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 text-purple-400 flex-shrink-0" />
          <span>{notification}</span>
        </div>
      )}

      {/* Main Content */}
      <div className="w-full space-y-6">
        {/* Header */}
        <DeliveryHeader
          activeTab={activeTab}
          selectedStatus={selectedStatus}
          searchQuery={searchQuery}
          ordersCounts={ordersCounts}
          onSelectTab={setActiveTab}
          onSelectStatus={setSelectedStatus}
          onSearchChange={setSearchQuery}
        />

        {/* Tab 1: Dispatcher Panel */}
        {activeTab === "panel" ? (
          <div className="space-y-4">
            {filteredOrders.length === 0 ? (
              <div className="bg-white p-12 rounded-2xl border border-slate-200 text-center text-slate-400">
                <Truck className="w-10 h-10 mx-auto text-slate-300 mb-2" />
                <h3 className="font-bold text-slate-700 text-sm">No hay órdenes en este estado</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Cambia de filtro para revisar otros pedidos de delivery.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredOrders.map((order) => (
                  <DeliveryCard
                    key={order.id}
                    order={order}
                    onAdvanceStatus={handleAdvanceStatus}
                    onAssignDriver={() => setTargetOrderForDriver(order)}
                    onTrackOrder={handleTrackOrder}
                  />
                ))}
              </div>
            )}
          </div>
        ) : (
          /* Tab 2: Live Tracking View */
          <LiveTrackingView
            orders={orders}
            currentOrder={selectedOrderForTracking}
            onSelectOrder={setSelectedOrderForTracking}
          />
        )}
      </div>

      {/* Assign Driver Modal */}
      <AssignDriverModal
        isOpen={Boolean(targetOrderForDriver)}
        order={targetOrderForDriver}
        drivers={drivers}
        onClose={() => setTargetOrderForDriver(null)}
        onAssign={handleAssignDriver}
      />
    </AdminLayoutShell>
  );
}
