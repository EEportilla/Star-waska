"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { 
  Store, 
  Boxes, 
  Truck, 
  BarChart3, 
  ShoppingBag, 
  ShieldCheck, 
  ArrowUpRight,
  TrendingUp,
  AlertTriangle,
  Receipt,
  CreditCard,
  Banknote,
  Smartphone,
  CheckCircle2,
  PackageOpen,
  ArrowRight,
  ExternalLink,
  RefreshCw,
  Clock,
  Sparkles
} from "lucide-react";
import { AdminLayoutShell } from "@/components/navigation/AdminLayoutShell";
import { formatCurrency } from "@/lib/utils";
import { getProducts } from "@/lib/services/catalog-service";
import { Product } from "@/types";
import { INITIAL_PRODUCTS } from "@/lib/data/mock-data";
import { 
  INITIAL_HISTORICAL_RECEIPTS, 
  INITIAL_RESTOCK_SUGGESTIONS, 
  getCalculatedShiftReport 
} from "@/lib/services/reporting-service";
import { INITIAL_ACTIVE_ORDERS } from "@/lib/services/delivery-service";

export default function AdminDashboardPage() {
  const [products, setProducts] = useState<Product[]>(INITIAL_PRODUCTS);
  const [isLoading, setIsLoading] = useState(false);

  // Datos en vivo / consolidados
  const shiftReport = getCalculatedShiftReport(INITIAL_HISTORICAL_RECEIPTS);
  const activeDeliveries = INITIAL_ACTIVE_ORDERS.filter(
    (o) => o.status === "pending" || o.status === "preparing" || o.status === "in_transit"
  );
  const criticalStockItems = INITIAL_RESTOCK_SUGGESTIONS.filter(
    (item) => item.urgency === "critical" || item.urgency === "warning"
  );

  useEffect(() => {
    async function loadStats() {
      setIsLoading(true);
      const data = await getProducts();
      setProducts(data);
      setIsLoading(false);
    }
    loadStats();
  }, []);

  // Total valorizado aproximado de inventario
  const totalStockValue = products.reduce((acc, p) => {
    const cost = p.cost_price || p.price * 0.75;
    return acc + p.current_stock * cost;
  }, 0);

  const totalUnitsInWarehouse = products.reduce((acc, p) => acc + p.current_stock, 0);

  return (
    <AdminLayoutShell
      criticalStockCount={criticalStockItems.length}
      activeDeliveriesCount={activeDeliveries.length}
    >
      <div className="space-y-6">
        

        {/* 4 KPIs Estratégicos */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* KPI 1: Ventas del Turno */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs hover:border-amber-400/60 transition-colors">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
                Ventas del Turno
              </span>
              <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
                <Banknote className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3">
              <h3 className="text-2xl font-black text-slate-900 tracking-tight">
                {formatCurrency(shiftReport.totalSales)}
              </h3>
              <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-600 font-semibold">
                <span className="text-emerald-700 font-black flex items-center">
                  <TrendingUp className="w-3.5 h-3.5 mr-0.5" />
                  {shiftReport.totalOrdersCount} órdenes
                </span>
                <span>(POS + Delivery)</span>
              </div>
            </div>
          </div>

          {/* KPI 2: Stock Crítico / Alertas */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs hover:border-rose-400/60 transition-colors">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
                Alertas de Stock
              </span>
              <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center font-bold">
                <AlertTriangle className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3">
              <h3 className="text-2xl font-black text-slate-900 tracking-tight">
                {criticalStockItems.length}{" "}
                <span className="text-sm font-semibold text-slate-600">ítems</span>
              </h3>
              <p className="mt-1 text-xs text-rose-800 font-bold flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-600"></span>
                Bajo stock mínimo requerido
              </p>
            </div>
          </div>

          {/* KPI 3: Despachos Activos */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs hover:border-purple-400/60 transition-colors">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
                Despachos en Curso
              </span>
              <div className="w-9 h-9 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center font-bold">
                <Truck className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3">
              <h3 className="text-2xl font-black text-slate-900 tracking-tight">
                {activeDeliveries.length}{" "}
                <span className="text-sm font-semibold text-slate-600">pedidos</span>
              </h3>
              <p className="mt-1 text-xs text-purple-800 font-bold flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-purple-600 animate-ping"></span>
                Monitoreo GPS en tiempo real
              </p>
            </div>
          </div>

          {/* KPI 4: Valorización de Inventario */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs hover:border-blue-400/60 transition-colors">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
                Valor en Almacén
              </span>
              <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
                <PackageOpen className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3">
              <h3 className="text-2xl font-black text-slate-900 tracking-tight">
                {isLoading ? "Cargando..." : formatCurrency(totalStockValue)}
              </h3>
              <p className="mt-1 text-xs text-slate-600 font-semibold">
                {products.length} productos ({totalUnitsInWarehouse} unidades)
              </p>
            </div>
          </div>
        </div>

        {/* Sección de 2 Columnas: Desglose de Ventas vs Actividad Reciente */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Columna Izquierda: Desglose por Método de Pago & Canales (1 columna) */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h2 className="text-sm font-black text-slate-900 uppercase tracking-wider flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-amber-600" />
                <span>Cobros por Canal & Método</span>
              </h2>
              <span className="text-[11px] font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md">
                Turno Actual
              </span>
            </div>

            {/* Canales */}
            <div className="space-y-3">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold">
                    <Store className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-800">POS Mostrador</p>
                    <p className="text-[10px] text-slate-600">Venta presencial en tienda</p>
                  </div>
                </div>
                <span className="text-sm font-black text-slate-900">
                  {formatCurrency(shiftReport.totalPosSales)}
                </span>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-purple-100 text-purple-800 flex items-center justify-center font-bold">
                    <Truck className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-800">Delivery Web B2B</p>
                    <p className="text-[10px] text-slate-600">Pedidos vía web / furgón</p>
                  </div>
                </div>
                <span className="text-sm font-black text-slate-900">
                  {formatCurrency(shiftReport.totalDeliverySales)}
                </span>
              </div>
            </div>

            {/* Desglose de Métodos */}
            <div className="space-y-3 pt-2 border-t border-slate-100">
              <h3 className="text-xs font-extrabold text-slate-600 uppercase tracking-wider">
                Distribución en Gaveta / Cuentas
              </h3>

              <div className="flex items-center justify-between text-xs py-1">
                <span className="flex items-center gap-2 text-slate-700 font-semibold">
                  <Banknote className="w-4 h-4 text-emerald-600" /> Efectivo Neto en Caja
                </span>
                <span className="font-mono font-bold text-slate-900">
                  {formatCurrency(shiftReport.cashNetInDrawer)}
                </span>
              </div>

              <div className="flex items-center justify-between text-xs py-1">
                <span className="flex items-center gap-2 text-slate-700 font-semibold">
                  <Smartphone className="w-4 h-4 text-purple-600" /> Billeteras (Yape / Plin)
                </span>
                <span className="font-mono font-bold text-slate-900">
                  {formatCurrency(shiftReport.yapePlinTotal)}
                </span>
              </div>

              <div className="flex items-center justify-between text-xs py-1">
                <span className="flex items-center gap-2 text-slate-700 font-semibold">
                  <CreditCard className="w-4 h-4 text-blue-600" /> Tarjetas Débito / Crédito
                </span>
                <span className="font-mono font-bold text-slate-900">
                  {formatCurrency(shiftReport.cardTotal)}
                </span>
              </div>
            </div>

            <Link
              href="/reportes"
              className="w-full flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-colors"
            >
              <span>Ver Auditoría Completa de Turno</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {/* Columna Derecha: Feed Transaccional Reciente (2 columnas) */}
          <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-sm font-black text-slate-900 uppercase tracking-wider flex items-center gap-2">
                  <Receipt className="w-4 h-4 text-amber-600" />
                  <span>Últimas Transacciones Registradas</span>
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Auditoría de tickets, boletas y facturas emitidas recientemente
                </p>
              </div>

              <Link
                href="/reportes"
                className="text-xs font-bold text-amber-700 hover:text-amber-800 flex items-center gap-1"
              >
                <span>Ver historial</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {/* Tabla de Comprobantes Recientes */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-600 font-extrabold uppercase tracking-wider text-[10px]">
                    <th className="py-2.5 px-3">Comprobante</th>
                    <th className="py-2.5 px-3">Canal</th>
                    <th className="py-2.5 px-3">Cliente</th>
                    <th className="py-2.5 px-3">Pago</th>
                    <th className="py-2.5 px-3 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {INITIAL_HISTORICAL_RECEIPTS.slice(0, 5).map((rec) => (
                    <tr key={rec.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 px-3">
                        <span className="font-mono font-bold text-slate-900 block">
                          {rec.receiptNumber}
                        </span>
                        <span className="text-[10px] uppercase font-bold text-slate-600">
                          {rec.receiptType}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            rec.orderType === "pos"
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : "bg-purple-50 text-purple-700 border border-purple-200"
                          }`}
                        >
                          {rec.orderType === "pos" ? "Mostrador" : "Delivery"}
                        </span>
                      </td>
                      <td className="py-3 px-3 font-semibold text-slate-800">
                        {rec.customerName}
                      </td>
                      <td className="py-3 px-3">
                        <span className="uppercase text-[10px] font-bold text-slate-600">
                          {rec.paymentMethod}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-black text-slate-900">
                        {formatCurrency(rec.total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Alertas Rápidas de Reposición en el Footer del Card */}
            {criticalStockItems.length > 0 && (
              <div className="mt-4 p-3.5 rounded-xl bg-amber-50/80 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0" />
                  <p className="text-xs text-amber-900 font-medium">
                    Hay <strong className="font-bold">{criticalStockItems.length} productos</strong> con nivel de existencias por debajo de la reserva mínima.
                  </p>
                </div>
                <Link
                  href="/inventario"
                  className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs whitespace-nowrap self-start sm:self-auto transition-colors shadow-xs"
                >
                  Ver en Inventario
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </AdminLayoutShell>
  );
}
