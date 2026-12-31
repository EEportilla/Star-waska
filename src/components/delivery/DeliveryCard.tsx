"use client";

import { Order, OrderStatus } from "@/types";
import { formatPaymentMethodLabel } from "@/lib/services/reporting-service";
import { formatCurrency, formatDatePeru } from "@/lib/utils";
import {
  MapPin,
  Phone,
  User,
  Clock,
  ChevronRight,
  PackageCheck,
  Send,
  CheckCircle2,
  XCircle,
  Eye,
} from "lucide-react";

interface DeliveryCardProps {
  order: Order;
  onAdvanceStatus: (order: Order, nextStatus: OrderStatus) => void;
  onAssignDriver: (order: Order) => void;
  onTrackOrder: (order: Order) => void;
}

export function DeliveryCard({
  order,
  onAdvanceStatus,
  onAssignDriver,
  onTrackOrder,
}: DeliveryCardProps) {
  const delivery = order.delivery;
  const sanitizedRecipientPhone = (delivery?.recipient_phone || "").replace(/[^\d+]/g, "");
  const hasRecipientPhoneDigits = /\d/.test(sanitizedRecipientPhone);

  const getStatusBadge = (status: OrderStatus) => {
    switch (status) {
      case "pending":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-300">
            <Clock className="w-3 h-3" />
            <span>1. Pendiente</span>
          </span>
        );
      case "preparing":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-blue-800 border border-blue-300 animate-pulse">
            <PackageCheck className="w-3 h-3" />
            <span>2. En Preparación</span>
          </span>
        );
      case "in_transit":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-purple-50 text-purple-800 border border-purple-300">
            <Send className="w-3 h-3 text-purple-600" />
            <span>3. En Ruta de Entrega</span>
          </span>
        );
      case "delivered":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-300">
            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
            <span>4. Entregado</span>
          </span>
        );
      case "cancelled":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-800 border border-rose-300">
            <XCircle className="w-3 h-3 text-rose-600" />
            <span>Cancelado</span>
          </span>
        );
      default:
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700">
            {status}
          </span>
        );
    }
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition-all duration-150 overflow-hidden flex flex-col justify-between">
      {/* Card Header */}
      <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
        <div>
          <span className="text-sm font-black text-slate-900 font-mono block">
            {order.order_number}
          </span>
          <span className="text-[11px] text-slate-500 font-medium">
            {formatDatePeru(order.created_at)}
          </span>
        </div>
        {getStatusBadge(order.status)}
      </div>

      {/* Card Body */}
      <div className="p-4 space-y-3 flex-1 text-xs text-slate-700">
        {/* Recipient & Phone */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 font-bold text-slate-900 text-sm">
            <User className="w-4 h-4 text-slate-400" />
            <span>{delivery?.recipient_name || "Cliente Delivery"}</span>
          </div>

          {delivery?.recipient_phone && (
            hasRecipientPhoneDigits ? (
              <a
                href={`tel:${sanitizedRecipientPhone}`}
                className="inline-flex items-center gap-1 text-[11px] text-blue-700 font-bold bg-blue-50 px-2 py-0.5 rounded border border-blue-200 hover:bg-blue-100"
              >
                <Phone className="w-3 h-3" />
                <span>{delivery.recipient_phone}</span>
              </a>
            ) : (
              <span className="inline-flex items-center gap-1 text-[11px] text-slate-600 font-semibold bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                <Phone className="w-3 h-3" />
                <span>{delivery.recipient_phone}</span>
              </span>
            )
          )}
        </div>

        {/* Address & Notes */}
        <div className="space-y-1 bg-slate-50 p-2.5 rounded-lg border border-slate-200">
          <div className="flex items-start gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-amber-600 flex-shrink-0 mt-0.5" />
            <span className="text-slate-800 font-semibold leading-tight">
              {delivery?.delivery_address || "Dirección no especificada"}
            </span>
          </div>
          {delivery?.delivery_notes && (
            <p className="text-[11px] text-slate-500 pl-5 italic">
              Ref: {delivery.delivery_notes}
            </p>
          )}
        </div>

        {/* Items Brief */}
        <div className="space-y-1">
          <span className="text-[10px] font-bold uppercase text-slate-400">
            Productos ({order.items?.length || 0}):
          </span>
          <div className="space-y-0.5">
            {order.items?.slice(0, 2).map((item, idx) => (
              <div key={idx} className="flex justify-between text-[11px] text-slate-600">
                <span className="truncate max-w-[200px]">{item.quantity}x {item.product?.name || "Bebida"}</span>
                <span className="font-mono">{formatCurrency(item.subtotal)}</span>
              </div>
            ))}
            {(order.items?.length || 0) > 2 && (
              <span className="text-[10px] text-slate-400 italic">
                + {(order.items?.length || 0) - 2} productos adicionales...
              </span>
            )}
          </div>
        </div>

        {/* Payment & Driver Info */}
        <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
          <div>
            <span className="text-[10px] text-slate-400 uppercase font-semibold block">Total</span>
            <span className="text-base font-black text-slate-900 font-mono">
              {formatCurrency(order.total)}
            </span>
            <span className="text-[10px] text-slate-500 block uppercase font-bold">
              {order.payment?.payment_method === "cash"
                ? "Efectivo contraentrega"
                : order.payment?.payment_method
                ? formatPaymentMethodLabel(order.payment.payment_method)
                : "Por confirmar"}
            </span>
          </div>

          {/* Assigned Driver Box */}
          <div className="text-right">
            <span className="text-[10px] text-slate-400 uppercase font-semibold block">Repartidor</span>
            {order.status === "delivered" || order.status === "cancelled" ? (
              <span className="text-xs font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded border border-slate-200 inline-block">
                {delivery?.driver ? delivery.driver.full_name : "Sin asignar"}
              </span>
            ) : delivery?.driver ? (
              <button
                type="button"
                onClick={() => onAssignDriver(order)}
                className="text-xs font-bold text-purple-700 bg-purple-50 hover:bg-purple-100 px-2 py-0.5 rounded border border-purple-200 transition-colors"
                title="Cambiar repartidor"
              >
                {delivery.driver.full_name}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onAssignDriver(order)}
                className="text-[11px] font-bold text-amber-700 bg-amber-50 hover:bg-amber-100 px-2 py-0.5 rounded border border-amber-200 transition-colors"
              >
                + Asignar Motorizado
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Card Action Footer */}
      <div className="p-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onTrackOrder(order)}
          className="py-2.5 sm:py-1.5 px-3 rounded-xl sm:rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors shadow-sm min-h-[42px] sm:min-h-0"
        >
          <Eye className="w-3.5 h-3.5 text-purple-600" />
          <span>Ver Rastreo</span>
        </button>

        {/* State Progression Button */}
        {order.status === "pending" && (
          <button
            type="button"
            onClick={() => onAdvanceStatus(order, "preparing")}
            className="py-2.5 sm:py-1.5 px-3.5 rounded-xl sm:rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center justify-center gap-1 transition-colors shadow-sm min-h-[42px] sm:min-h-0"
          >
            <span>Preparar</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        )}

        {order.status === "preparing" && (
          <button
            type="button"
            onClick={() => onAdvanceStatus(order, "in_transit")}
            className="py-2.5 sm:py-1.5 px-3.5 rounded-xl sm:rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors shadow-sm min-h-[42px] sm:min-h-0"
          >
            <span>Despachar en Ruta</span>
            <Send className="w-3.5 h-3.5" />
          </button>
        )}

        {order.status === "in_transit" && (
          <button
            type="button"
            onClick={() => onAdvanceStatus(order, "delivered")}
            className="py-2.5 sm:py-1.5 px-3.5 rounded-xl sm:rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors shadow-sm min-h-[42px] sm:min-h-0"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Confirmar Entrega</span>
          </button>
        )}

        {order.status === "delivered" && (
          <span className="py-1.5 px-2.5 rounded-lg bg-emerald-100 text-emerald-800 text-xs font-black flex items-center gap-1.5 border border-emerald-300">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            <span>Entregado con Éxito</span>
          </span>
        )}
      </div>
    </div>
  );
}
