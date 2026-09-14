"use client";

import Link from "next/link";
import { DeliveryOrderResult } from "@/lib/services/delivery-service";
import { formatCurrency, formatDatePeru } from "@/lib/utils";
import { 
  CheckCircle2, 
  MapPin, 
  Truck, 
  Phone, 
  ShoppingBag, 
  ArrowRight,
  Clock
} from "lucide-react";

interface OrderConfirmationModalProps {
  orderResult: DeliveryOrderResult | null;
  onClose: () => void;
}

export function OrderConfirmationModal({
  orderResult,
  onClose,
}: OrderConfirmationModalProps) {
  if (!orderResult) return null;

  const { order, delivery } = orderResult;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in select-none">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
        {/* Success Header */}
        <div className="p-5 bg-emerald-50 border-b border-emerald-200 text-center space-y-1">
          <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto mb-2 border border-emerald-200 shadow-xs">
            <CheckCircle2 className="w-7 h-7" />
          </div>
          <h2 className="text-lg font-black text-emerald-950">¡Pedido Registrado con Éxito!</h2>
          <p className="text-xs text-emerald-800">
            Tu orden ha entrado a la cola de preparación en tienda StarWaska.
          </p>
        </div>

        {/* Order Details Body */}
        <div className="p-5 space-y-4 overflow-y-auto text-xs text-slate-700">
          {/* Tracking badge */}
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-500 block">
                Código de Seguimiento
              </span>
              <span className="text-base font-black text-slate-900 font-mono">
                {order.order_number}
              </span>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-bold uppercase">
              Pendiente
            </span>
          </div>

          {/* Delivery destination */}
          <div className="space-y-2 p-3 bg-slate-50 rounded-xl border border-slate-200">
            <div className="flex items-start gap-2">
              <MapPin className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
              <div>
                <span className="font-bold text-slate-900 block">Punto de Entrega</span>
                <p className="text-slate-600">{delivery.delivery_address}</p>
                {delivery.delivery_notes && (
                  <p className="text-[11px] text-slate-500 italic mt-0.5">
                    Ref: {delivery.delivery_notes}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-4 pt-2 border-t border-slate-200 text-slate-600">
              <span className="flex items-center gap-1">
                <Phone className="w-3.5 h-3.5 text-slate-400" />
                {delivery.recipient_phone}
              </span>
              <span className="flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                Est: 30-45 min
              </span>
            </div>
          </div>

          {/* Summary Items */}
          <div className="space-y-1.5 border-t border-slate-200 pt-3">
            <div className="flex justify-between font-bold text-slate-800">
              <span>Productos ({order.items?.length || 0}):</span>
              <span className="font-mono">{formatCurrency(order.subtotal)}</span>
            </div>
            <div className="flex justify-between text-slate-500">
              <span>Costo de Envío:</span>
              <span className="font-mono">{formatCurrency(order.delivery_fee)}</span>
            </div>
            <div className="flex justify-between text-sm font-black text-slate-900 pt-1.5 border-t border-slate-200">
              <span>TOTAL A PAGAR:</span>
              <span className="text-base text-amber-700 font-mono">
                {formatCurrency(order.total)}
              </span>
            </div>
            <div className="flex justify-between text-[11px] text-slate-500 pt-0.5">
              <span>Método de pago:</span>
              <span className="uppercase font-bold text-slate-700">
                {order.payment?.payment_method}
              </span>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex flex-col gap-2">
          <Link
            href="/delivery"
            className="w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-xs transition-colors"
          >
            <Truck className="w-4 h-4 text-amber-400" />
            <span>Rastrear Despacho en Vivo (Módulo 5)</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>

          <button
            type="button"
            onClick={onClose}
            className="w-full py-2 px-4 rounded-xl bg-white hover:bg-slate-100 text-slate-700 font-bold text-xs border border-slate-200 transition-colors"
          >
            Seguir Comprando en la Tienda
          </button>
        </div>
      </div>
    </div>
  );
}
