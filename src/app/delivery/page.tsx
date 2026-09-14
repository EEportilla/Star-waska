"use client";

import { useState, useMemo } from "react";
import { Order, OrderStatus } from "@/types";
import { INITIAL_ACTIVE_ORDERS } from "@/lib/services/delivery-service";
import { ACTIVE_DRIVERS, DeliveryDriver } from "@/lib/data/drivers-data";
import { DeliveryHeader } from "@/components/delivery/DeliveryHeader";
import { DeliveryCard } from "@/components/delivery/DeliveryCard";
import { AssignDriverModal } from "@/components/delivery/AssignDriverModal";
import { LiveTrackingView } from "@/components/delivery/LiveTrackingView";
import { CheckCircle2, Truck } from "lucide-react";

import { AdminNavbar } from "@/components/navigation/AdminNavbar";

export default function DeliveryPage() {
  const [orders, setOrders] = useState<Order[]>(INITIAL_ACTIVE_ORDERS);
  const [activeTab, setActiveTab] = useState<"panel" | "tracking">("panel");
  const [selectedStatus, setSelectedStatus] = useState<OrderStatus | "all">("all");
  const [searchQuery, setSearchQuery] = useState("");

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

  // Advance delivery status (Realtime state transition)
  const handleAdvanceStatus = (order: Order, nextStatus: OrderStatus) => {
    setOrders((prev) =>
      prev.map((o) => {
        if (o.id === order.id) {
          const updatedDelivery = o.delivery ? { ...o.delivery, status: nextStatus } : undefined;
          return {
            ...o,
            status: nextStatus,
            delivery: updatedDelivery,
            updated_at: new Date().toISOString(),
          };
        }
        return o;
      })
    );

    const statusNames: Record<OrderStatus, string> = {
      pending: "Pendiente",
      preparing: "En Preparación",
      in_transit: "En Ruta",
      delivered: "Entregado",
      cancelled: "Cancelado",
    };

    triggerToast(`🚚 Orden ${order.order_number} actualizada a: "${statusNames[nextStatus]}".`);
  };

  // Assign driver handler
  const handleAssignDriver = (order: Order, driver: DeliveryDriver) => {
    setOrders((prev) =>
      prev.map((o) => {
        if (o.id === order.id && o.delivery) {
          return {
            ...o,
            delivery: {
              ...o.delivery,
              driver_id: driver.id,
              driver: driver,
              assigned_at: new Date().toISOString(),
            },
          };
        }
        return o;
      })
    );

    setTargetOrderForDriver(null);
    triggerToast(`🛵 Motorizado ${driver.full_name} asignado a la orden ${order.order_number}.`);
  };

  // Open live tracker for a specific order
  const handleTrackOrder = (order: Order) => {
    setSelectedOrderForTracking(order);
    setActiveTab("tracking");
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col justify-between select-none">
      <AdminNavbar />

      {/* Toast Notification */}
      {notification && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-xl text-xs font-bold shadow-xl flex items-center gap-2 animate-in fade-in slide-in-from-top-2">
          <CheckCircle2 className="w-4 h-4 text-purple-400" />
          <span>{notification}</span>
        </div>
      )}

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 w-full space-y-6">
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
        onClose={() => setTargetOrderForDriver(null)}
        onAssign={handleAssignDriver}
      />

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-4 text-center text-xs text-slate-500 mt-8">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>StarWaska • Módulo 5: Logística y Seguimiento de Despachos en Vivo</span>
          <span>Desarrollado por: <strong>Efraín Emiliano Portilla Alanoca</strong></span>
        </div>
      </footer>
    </div>
  );
}
