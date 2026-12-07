"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import {
  Store,
  Truck,
  TrendingUp,
  AlertTriangle,
  Receipt,
  CreditCard,
  Banknote,
  Smartphone,
  PackageOpen,
  ArrowRight,
  Landmark,
} from "lucide-react";
import { AdminLayoutShell } from "@/components/navigation/AdminLayoutShell";
import { formatCurrency } from "@/lib/utils";
import { getProducts, getCategories } from "@/lib/services/catalog-service";
import { getCurrentUserProfile } from "@/lib/services/auth-service";
import { Product, Category, Order } from "@/types";
import {
  ShiftReport,
  HistoricalReceipt,
  createEmptyShiftReport,
  getShiftReportFromDb,
  getHistoricalReceiptsFromDb,
  buildRestockSuggestionsFromProducts,
  formatPaymentMethodLabel,
} from "@/lib/services/reporting-service";
import { getActiveDeliveryOrders } from "@/lib/services/delivery-service";

export default function AdminDashboardPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [shiftReport, setShiftReport] = useState<ShiftReport>(() =>
    createEmptyShiftReport("today")
  );
  const [receipts, setReceipts] = useState<HistoricalReceipt[]>([]);
  const [deliveries, setDeliveries] = useState<Order[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    async function loadStats() {
      setIsLoading(true);
      try {
        const userSession = await getCurrentUserProfile();
        const activeUserName =
          userSession.profile?.full_name || userSession.user?.email?.split("@")[0];

        const [prodData, catData, reportData, recData, delData] = await Promise.all([
          getProducts({ includeCost: true, allowMockFallback: false }),
          getCategories({ allowMockFallback: false }),
          getShiftReportFromDb("today", activeUserName),
          getHistoricalReceiptsFromDb("today", 10),
          getActiveDeliveryOrders(100),
        ]);

        if (!isMounted) return;
        setProducts(prodData);
        setCategories(catData);
        setShiftReport(reportData);
        setReceipts(recData);
        setDeliveries(delData);
      } catch (err) {
        console.warn("Error al cargar estadísticas del dashboard:", err);
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    loadStats();
    return () => {
      isMounted = false;
    };
  }, []);

  const activeDeliveries = useMemo(
    () =>
      deliveries.filter(
        (o) => o.status === "pending" || o.status === "preparing" || o.status === "in_transit"
      ),
    [deliveries]
  );

  const criticalStockItems = useMemo(() => {
    const suggestions = buildRestockSuggestionsFromProducts(products, categories);
    return suggestions.filter((item) => item.urgency === "critical" || item.urgency === "warning");
  }, [products, categories]);

  const totalStockValue = useMemo(
    () =>
      products.reduce((acc, p) => {
        const cost =
          p.cost_price !== null && p.cost_price !== undefined ? p.cost_price : p.price * 0.75;
        return acc + p.current_stock * cost;
      }, 0),
    [products]
  );

  const totalUnitsInWarehouse = useMemo(
    () => products.reduce((acc, p) => acc + p.current_stock, 0),
    [products]
  );

  return (
    <AdminLayoutShell
      criticalStockCount={criticalStockItems.length}
      activeDeliveriesCount={activeDeliveries.length}
    >
      <div className="space-y-6">
        {/* 4 KPIs Estratégicos */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* KPI 1: Ventas del Día */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm hover:border-amber-400/60 transition-colors">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
                Ventas de Hoy
              </span>
              <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
                <Banknote className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3">
              <h3 className="text-2xl font-black font-mono text-slate-900 tracking-tight">
                {isLoading ? "..." : formatCurrency(shiftReport.totalSales)}
              </h3>
              <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-600 font-semibold">
                <span className="text-emerald-700 font-black font-mono flex items-center">
                  <TrendingUp className="w-3.5 h-3.5 mr-0.5" />
                  {shiftReport.totalOrdersCount} órdenes
                </span>
                <span>(POS + Delivery)</span>
              </div>
            </div>
          </div>

          {/* KPI 2: Stock Crítico / Alertas */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm hover:border-rose-400/60 transition-colors">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
                Alertas de Stock
              </span>
              <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center font-bold">
                <AlertTriangle className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3">
              <h3 className="text-2xl font-black font-mono text-slate-900 tracking-tight">
                {isLoading ? "..." : criticalStockItems.length}{" "}
                <span className="text-sm font-sans font-semibold text-slate-600">ítems</span>
              </h3>
              <p className="mt-1 text-xs text-rose-800 font-bold flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-600"></span>
                Bajo stock mínimo requerido
              </p>
            </div>
          </div>

          {/* KPI 3: Despachos Activos */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm hover:border-purple-400/60 transition-colors">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
                Despachos en Curso
              </span>
              <div className="w-9 h-9 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center font-bold">
                <Truck className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3">
              <h3 className="text-2xl font-black font-mono text-slate-900 tracking-tight">
                {isLoading ? "..." : activeDeliveries.length}{" "}
                <span className="text-sm font-sans font-semibold text-slate-600">pedidos</span>
              </h3>
              <p className="mt-1 text-xs text-purple-800 font-bold flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-purple-600"></span>
                Seguimiento en tiempo real
              </p>
            </div>
          </div>

          {/* KPI 4: Valorización de Inventario */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm hover:border-blue-400/60 transition-colors">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
                Valor en Almacén
              </span>
              <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
                <PackageOpen className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3">
              <h3 className="text-2xl font-black font-mono text-slate-900 tracking-tight">
                {isLoading ? "..." : formatCurrency(totalStockValue)}
              </h3>
              <p className="mt-1 text-xs text-slate-600 font-semibold font-mono">
                {products.length} productos ({totalUnitsInWarehouse} unid.)
              </p>
            </div>
          </div>
        </div>

        {/* Sección de 2 Columnas: Desglose de Ventas vs Actividad Reciente */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Columna Izquierda: Desglose por Método de Pago & Canales */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h2 className="text-sm font-black text-slate-900 uppercase tracking-wider flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-amber-600" />
                <span>Cobros por Canal & Método</span>
              </h2>
              <span className="text-[11px] font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md">
                Hoy (Lima)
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
                <span className="text-sm font-black font-mono text-slate-900">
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
                    <p className="text-[10px] text-slate-600">Pedidos entregados y cobrados</p>
                  </div>
                </div>
                <span className="text-sm font-black font-mono text-slate-900">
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

              {shiftReport.bankTransferTotal > 0 && (
                <div className="flex items-center justify-between text-xs py-1">
                  <span className="flex items-center gap-2 text-slate-700 font-semibold">
                    <Landmark className="w-4 h-4 text-amber-600" /> Transferencias B2B
                  </span>
                  <span className="font-mono font-bold text-slate-900">
                    {formatCurrency(shiftReport.bankTransferTotal)}
                  </span>
                </div>
              )}
            </div>

            <Link
              href="/reportes"
              className="w-full flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-colors"
            >
              <span>Ver Auditoría Completa de Turno</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {/* Columna Derecha: Feed Transaccional Reciente */}
          <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-sm font-black text-slate-900 uppercase tracking-wider flex items-center gap-2">
                  <Receipt className="w-4 h-4 text-amber-600" />
                  <span>Últimas Transacciones Registradas</span>
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Comprobantes reales emitidos hoy en mostrador y delivery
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
                  {receipts.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-10 px-3 text-center text-slate-500">
                        {isLoading
                          ? "Cargando comprobantes desde PostgreSQL..."
                          : "Aún no se han emitido comprobantes hoy en la base de datos."}
                      </td>
                    </tr>
                  ) : (
                    receipts.slice(0, 5).map((rec) => (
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
                            {formatPaymentMethodLabel(rec.paymentMethod)}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-black text-slate-900">
                          {formatCurrency(rec.total)}
                        </td>
                      </tr>
                    ))
                  )}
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
                  className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs whitespace-nowrap self-start sm:self-auto transition-colors shadow-sm"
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
