"use client";

import { useState, useEffect, useMemo, useRef, useCallback } from "react";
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
  Flame,
  Percent,
  BarChart3,
  RefreshCw,
  Calendar,
  CheckCircle2,
} from "lucide-react";
import { AdminLayoutShell } from "@/components/navigation/AdminLayoutShell";
import { formatCurrency, formatDatePeru } from "@/lib/utils";
import { roundMoney } from "@/lib/pricing";
import { getProducts, getCategories } from "@/lib/services/catalog-service";
import { Product, Category, Order } from "@/types";
import {
  ReportPeriod,
  ShiftReport,
  HistoricalReceipt,
  ProductRotationItem,
  createEmptyShiftReport,
  getShiftReportFromDb,
  getHistoricalReceiptsFromDb,
  getProductRotationFromDb,
  buildRestockSuggestionsFromProducts,
  formatPaymentMethodLabel,
} from "@/lib/services/reporting-service";
import { getActiveDeliveryOrders } from "@/lib/services/delivery-service";

type DashboardPeriod = Extract<ReportPeriod, "today" | "week" | "month">;

const PERIOD_OPTIONS: Array<{ value: DashboardPeriod; label: string; shortDesc: string }> = [
  { value: "today", label: "Hoy", shortDesc: "Hoy (America/Lima)" },
  { value: "week", label: "Últimos 7 Días", shortDesc: "Últimos 7 días" },
  { value: "month", label: "Mes en Curso", shortDesc: "Mes actual" },
];

export default function AdminDashboardPage() {
  const [selectedPeriod, setSelectedPeriod] = useState<DashboardPeriod>("today");
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [deliveries, setDeliveries] = useState<Order[]>([]);

  const [shiftReport, setShiftReport] = useState<ShiftReport>(() =>
    createEmptyShiftReport("today")
  );
  const [receipts, setReceipts] = useState<HistoricalReceipt[]>([]);
  const [rotationItems, setRotationItems] = useState<ProductRotationItem[]>([]);

  const [isLoadingBase, setIsLoadingBase] = useState(true);
  const [isLoadingPeriod, setIsLoadingPeriod] = useState(true);

  const isMountedRef = useRef(true);
  const baseRequestIdRef = useRef(0);
  const requestIdRef = useRef(0);

  const loadBaseContext = useCallback(async () => {
    const currentBaseId = ++baseRequestIdRef.current;
    setIsLoadingBase(true);
    try {
      const [prodData, catData, delData] = await Promise.all([
        getProducts({ includeCost: true, allowMockFallback: false }),
        getCategories({ allowMockFallback: false }),
        getActiveDeliveryOrders(100),
      ]);

      if (!isMountedRef.current || baseRequestIdRef.current !== currentBaseId) return;
      setProducts(prodData);
      setCategories(catData);
      setDeliveries(delData);
    } catch (err) {
      console.warn("Error al cargar contexto base del dashboard:", err);
    } finally {
      if (isMountedRef.current && baseRequestIdRef.current === currentBaseId) {
        setIsLoadingBase(false);
      }
    }
  }, []);

  const loadPeriodMetrics = useCallback(async (period: DashboardPeriod) => {
    const currentRequestId = ++requestIdRef.current;
    setIsLoadingPeriod(true);

    try {
      const [reportData, recData, rotData] = await Promise.all([
        getShiftReportFromDb(period),
        getHistoricalReceiptsFromDb(period, 10),
        getProductRotationFromDb(period),
      ]);

      if (!isMountedRef.current || requestIdRef.current !== currentRequestId) return;
      setShiftReport(reportData);
      setReceipts(recData);
      setRotationItems(rotData);
    } catch (err) {
      console.warn("Error al cargar métricas del periodo:", err);
    } finally {
      if (isMountedRef.current && requestIdRef.current === currentRequestId) {
        setIsLoadingPeriod(false);
      }
    }
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    loadBaseContext();
    return () => {
      isMountedRef.current = false;
      baseRequestIdRef.current += 1;
      requestIdRef.current += 1;
    };
  }, [loadBaseContext]);

  useEffect(() => {
    loadPeriodMetrics(selectedPeriod);
  }, [selectedPeriod, loadPeriodMetrics]);

  const handleRefreshAll = () => {
    loadBaseContext();
    loadPeriodMetrics(selectedPeriod);
  };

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
      roundMoney(
        products.reduce((acc, p) => {
          const rawCost = Number(p.cost_price);
          const cost =
            p.cost_price !== null &&
            p.cost_price !== undefined &&
            Number.isFinite(rawCost) &&
            rawCost > 0
              ? rawCost
              : roundMoney(p.price * 0.75);
          return acc + p.current_stock * cost;
        }, 0)
      ),
    [products]
  );

  const totalUnitsInWarehouse = useMemo(
    () => products.reduce((acc, p) => acc + p.current_stock, 0),
    [products]
  );

  const profitability = useMemo(() => {
    const raw = rotationItems.reduce(
      (acc, item) => {
        acc.revenue += item.totalRevenue;
        acc.cost += item.totalCost;
        acc.profit += item.grossProfit;
        acc.units += item.unitsSold;
        return acc;
      },
      { revenue: 0, cost: 0, profit: 0, units: 0 }
    );
    const revenue = roundMoney(raw.revenue);
    const cost = roundMoney(raw.cost);
    const profit = roundMoney(raw.profit);
    const marginPercent = revenue > 0 ? Math.round((profit / revenue) * 1000) / 10 : 0;
    return { revenue, cost, profit, units: raw.units, marginPercent };
  }, [rotationItems]);

  const topProducts = useMemo(() => rotationItems.slice(0, 6), [rotationItems]);
  const maxTopRevenue = useMemo(
    () => topProducts.reduce((max, item) => Math.max(max, item.totalRevenue), 0),
    [topProducts]
  );

  const posSharePercent =
    shiftReport.totalSales > 0
      ? Math.min(100, Math.max(0, Math.round((shiftReport.totalPosSales / shiftReport.totalSales) * 100)))
      : 0;
  const deliverySharePercent =
    shiftReport.totalSales > 0 ? Math.max(0, 100 - posSharePercent) : 0;

  const periodMeta =
    PERIOD_OPTIONS.find((opt) => opt.value === selectedPeriod) || PERIOD_OPTIONS[0];
  const isRefreshing = isLoadingBase || isLoadingPeriod;

  const getMarginBadgeClass = (margin: number) => {
    if (margin >= 25) return "bg-emerald-50 text-emerald-800 border-emerald-200";
    if (margin >= 15) return "bg-amber-50 text-amber-800 border-amber-200";
    return "bg-rose-50 text-rose-700 border-rose-200";
  };

  return (
    <AdminLayoutShell
      criticalStockCount={criticalStockItems.length}
      activeDeliveriesCount={activeDeliveries.length}
    >
      <div className="space-y-6">
        {/* Barra de Contexto + Selector de Periodo */}
        <div className="bg-white px-5 py-4 rounded-2xl border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              Resumen Gerencial & Rentabilidad
            </h1>
            <p className="text-sm text-slate-600 mt-0.5">
              Ventas reales, productos más vendidos, márgenes de ganancia y estado operativo ({periodMeta.shortDesc}).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <div
              role="group"
              aria-label="Seleccionar periodo del dashboard"
              className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 max-w-full overflow-x-auto flex-1 sm:flex-initial"
            >
              <Calendar className="w-4 h-4 text-slate-500 ml-2 mr-1.5 hidden sm:block flex-shrink-0" />
              {PERIOD_OPTIONS.map((opt) => {
                const active = selectedPeriod === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelectedPeriod(opt.value)}
                    className={`px-2.5 sm:px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-bold whitespace-nowrap transition-all ${
                      active
                        ? "bg-white text-slate-900 shadow-sm border border-slate-200"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleRefreshAll}
              disabled={isRefreshing}
              className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-sm font-bold flex items-center gap-2 shadow-sm transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${isRefreshing ? "animate-spin" : ""}`} />
              <span className="hidden sm:inline">Actualizar</span>
            </button>
          </div>
        </div>

        {/* 5 KPIs Estratégicos de Alta Legibilidad */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5 gap-4">
          {/* KPI 1: Ventas del Periodo */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm hover:border-amber-400/60 transition-colors min-w-0">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-600 truncate">
                Ventas · {periodMeta.label}
              </span>
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100 flex items-center justify-center flex-shrink-0">
                <Banknote className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3">
              <h3 className="text-2xl 2xl:text-[26px] font-black font-mono tabular-nums text-slate-900 tracking-tight truncate">
                {isLoadingPeriod ? "..." : formatCurrency(shiftReport.totalSales)}
              </h3>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-sm text-slate-600 font-semibold">
                <span className="text-emerald-700 font-black font-mono flex items-center whitespace-nowrap">
                  <TrendingUp className="w-4 h-4 mr-1" />
                  {isLoadingPeriod ? "—" : `${shiftReport.totalOrdersCount} órdenes`}
                </span>
                <span className="text-slate-400">·</span>
                <span className="whitespace-nowrap">
                  {isLoadingPeriod ? "—" : `${profitability.units} unid.`}
                </span>
              </div>
            </div>
          </div>

          {/* KPI 2: Ganancia Bruta & Margen % */}
          <div
            title="Calculado sobre ingresos y costo de mercadería (excluye flete de delivery)"
            className={`bg-white p-5 rounded-2xl border shadow-sm transition-colors min-w-0 ${
              profitability.profit >= 0
                ? "border-emerald-200 hover:border-emerald-400"
                : "border-rose-200 hover:border-rose-400"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-600 truncate">
                Ganancia (Mercadería)
              </span>
              <div
                className={`w-10 h-10 rounded-xl border flex items-center justify-center flex-shrink-0 ${
                  profitability.profit >= 0
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : "bg-rose-50 text-rose-700 border-rose-200"
                }`}
              >
                <Percent className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3">
              <h3
                className={`text-2xl 2xl:text-[26px] font-black font-mono tabular-nums tracking-tight truncate ${
                  profitability.profit >= 0 ? "text-emerald-700" : "text-rose-700"
                }`}
              >
                {isLoadingPeriod ? "..." : formatCurrency(profitability.profit)}
              </h3>
              <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1.5 text-sm">
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded-md font-mono font-bold text-xs border whitespace-nowrap ${getMarginBadgeClass(
                    profitability.marginPercent
                  )}`}
                >
                  {isLoadingPeriod ? "Margen —" : `Margen ${profitability.marginPercent.toFixed(1)}%`}
                </span>
                <span className="text-xs text-slate-500 font-mono whitespace-nowrap">
                  {isLoadingPeriod ? "Costo —" : `Costo ${formatCurrency(profitability.cost)}`}
                </span>
              </div>
            </div>
          </div>

          {/* KPI 3: Stock Crítico / Alertas */}
          <Link
            href="/inventario"
            className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm hover:border-rose-400/70 transition-colors block min-w-0"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-600 truncate">
                Alertas de Stock
              </span>
              <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 border border-rose-100 flex items-center justify-center flex-shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3">
              <h3 className="text-2xl 2xl:text-[26px] font-black font-mono tabular-nums text-slate-900 tracking-tight truncate">
                {isLoadingBase ? "..." : criticalStockItems.length}{" "}
                <span className="text-base font-sans font-semibold text-slate-600">ítems</span>
              </h3>
              <p className="mt-1.5 text-sm text-rose-700 font-bold flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-rose-600 flex-shrink-0" />
                <span className="truncate">Bajo stock mínimo</span>
              </p>
            </div>
          </Link>

          {/* KPI 4: Despachos Activos */}
          <Link
            href="/delivery"
            className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm hover:border-purple-400/70 transition-colors block min-w-0"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-600 truncate">
                Despachos en Curso
              </span>
              <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 border border-purple-100 flex items-center justify-center flex-shrink-0">
                <Truck className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3">
              <h3 className="text-2xl 2xl:text-[26px] font-black font-mono tabular-nums text-slate-900 tracking-tight truncate">
                {isLoadingBase ? "..." : activeDeliveries.length}{" "}
                <span className="text-base font-sans font-semibold text-slate-600">pedidos</span>
              </h3>
              <p className="mt-1.5 text-sm text-purple-700 font-bold flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-purple-600 flex-shrink-0" />
                <span className="truncate">Seguimiento en vivo</span>
              </p>
            </div>
          </Link>

          {/* KPI 5: Valorización de Inventario */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm hover:border-blue-400/60 transition-colors sm:col-span-2 lg:col-span-2 2xl:col-span-1 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-600 truncate">
                Valor en Almacén
              </span>
              <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 border border-blue-100 flex items-center justify-center flex-shrink-0">
                <PackageOpen className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3">
              <h3 className="text-2xl 2xl:text-[26px] font-black font-mono tabular-nums text-slate-900 tracking-tight truncate">
                {isLoadingBase ? "..." : formatCurrency(totalStockValue)}
              </h3>
              <p className="mt-1.5 text-sm text-slate-600 font-semibold font-mono truncate">
                {products.length} SKUs · {totalUnitsInWarehouse} unid.
              </p>
            </div>
          </div>
        </div>

        {/* Fila Principal (12 cols): Productos Más Vendidos & Márgenes + Cobros por Canal/Método */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          {/* Izquierda (7 cols): Top Productos Más Vendidos & Márgenes */}
          <div className="xl:col-span-7 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 border border-amber-200 flex items-center justify-center flex-shrink-0">
                  <Flame className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-black text-slate-900 tracking-tight">
                    Productos Más Vendidos & Márgenes
                  </h2>
                  <p className="text-sm text-slate-600">
                    Top productos con mayor salida, ganancia bruta y margen porcentual ({periodMeta.label}).
                  </p>
                </div>
              </div>

              <Link
                href="/reportes"
                className="text-sm font-bold text-amber-700 hover:text-amber-800 inline-flex items-center gap-1"
              >
                <span>Ver ranking completo</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            {isLoadingPeriod ? (
              <div className="py-12 text-center text-sm text-slate-500 font-medium">
                Calculando productos más vendidos y márgenes desde PostgreSQL...
              </div>
            ) : topProducts.length === 0 ? (
              <div className="py-12 text-center space-y-2">
                <BarChart3 className="w-10 h-10 mx-auto text-slate-300" />
                <p className="text-base font-bold text-slate-700">
                  Sin ventas completadas en {periodMeta.label.toLowerCase()}
                </p>
                <p className="text-sm text-slate-500">
                  Prueba cambiando el periodo a <strong>Últimos 7 Días</strong> o registra una venta en el POS.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm text-slate-700">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-600 font-extrabold uppercase tracking-wider text-xs">
                      <th className="py-3 pr-3">#</th>
                      <th className="py-3 px-3">Producto & Participación</th>
                      <th className="py-3 px-3 text-center">Vendidas</th>
                      <th className="py-3 px-3 text-right">Ventas</th>
                      <th className="py-3 px-3 text-right">Ganancia</th>
                      <th className="py-3 pl-3 text-center">Margen</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {topProducts.map((item, idx) => {
                      const barWidth =
                        maxTopRevenue > 0
                          ? Math.max(8, Math.round((item.totalRevenue / maxTopRevenue) * 100))
                          : 0;

                      return (
                        <tr key={item.productId} className="hover:bg-slate-50/90 transition-colors">
                          <td className="py-3.5 pr-3 font-mono font-black text-slate-500">
                            #{idx + 1}
                          </td>
                          <td className="py-3.5 px-3 min-w-[230px]">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-slate-900 leading-snug">
                                {item.productName}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5 font-mono">
                              <span className="font-sans font-semibold text-slate-600">
                                {item.categoryName}
                              </span>
                              <span>·</span>
                              <span>P.V. {formatCurrency(item.unitPrice)}</span>
                              <span>·</span>
                              <span>Costo {formatCurrency(item.costPrice)}</span>
                            </div>
                            <div className="mt-2 h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-amber-500 rounded-full transition-all duration-300"
                                style={{ width: `${barWidth}%` }}
                              />
                            </div>
                          </td>
                          <td className="py-3.5 px-3 text-center font-mono font-black text-slate-900 text-base whitespace-nowrap">
                            {item.unitsSold}
                          </td>
                          <td className="py-3.5 px-3 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                            {formatCurrency(item.totalRevenue)}
                          </td>
                          <td
                            className={`py-3.5 px-3 text-right font-mono font-black whitespace-nowrap ${
                              item.grossProfit >= 0 ? "text-emerald-700" : "text-rose-700"
                            }`}
                          >
                            {formatCurrency(item.grossProfit)}
                          </td>
                          <td className="py-3.5 pl-3 text-center whitespace-nowrap">
                            <span
                              className={`inline-flex items-center px-2.5 py-1 rounded-lg font-mono font-bold text-xs border ${getMarginBadgeClass(
                                item.marginPercent
                              )}`}
                            >
                              {item.marginPercent.toFixed(1)}%
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Derecha (5 cols): Cobros por Canal & Métodos de Pago */}
          <div
            className={`xl:col-span-5 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between space-y-6 transition-opacity ${
              isLoadingPeriod ? "opacity-60" : "opacity-100"
            }`}
          >
            <div className="space-y-6">
              <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                <h2 className="text-base sm:text-lg font-black text-slate-900 tracking-tight flex items-center gap-2.5">
                  <CreditCard className="w-5 h-5 text-amber-600" />
                  <span>Cobros por Canal & Método</span>
                </h2>
                <span className="text-xs font-bold text-slate-700 bg-slate-100 border border-slate-200 px-2.5 py-1 rounded-lg">
                  {periodMeta.label}
                </span>
              </div>

              {/* Canales con barra de proporción */}
              <div className="space-y-3.5">
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center flex-shrink-0">
                        <Store className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-slate-900">POS Mostrador</p>
                        <p className="text-xs text-slate-600">Venta presencial en tienda</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="text-base font-black font-mono text-slate-900 block">
                        {formatCurrency(shiftReport.totalPosSales)}
                      </span>
                      <span className="text-xs font-mono font-bold text-emerald-700">
                        {posSharePercent}% del total
                      </span>
                    </div>
                  </div>
                  <div className="h-2 bg-slate-200/70 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 rounded-full transition-all"
                      style={{ width: `${posSharePercent}%` }}
                    />
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-lg bg-purple-100 text-purple-800 flex items-center justify-center flex-shrink-0">
                        <Truck className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-slate-900">Delivery Web B2B</p>
                        <p className="text-xs text-slate-600">Pedidos entregados y cobrados</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="text-base font-black font-mono text-slate-900 block">
                        {formatCurrency(shiftReport.totalDeliverySales)}
                      </span>
                      <span className="text-xs font-mono font-bold text-purple-700">
                        {deliverySharePercent}% del total
                      </span>
                    </div>
                  </div>
                  <div className="h-2 bg-slate-200/70 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-purple-500 rounded-full transition-all"
                      style={{ width: `${deliverySharePercent}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Desglose de Métodos */}
              <div className="space-y-3 pt-4 border-t border-slate-100">
                <h3 className="text-xs font-extrabold text-slate-600 uppercase tracking-wider">
                  Distribución en Gaveta / Cuentas
                </h3>

                <div className="flex items-center justify-between text-sm py-1.5">
                  <span className="flex items-center gap-2.5 text-slate-700 font-semibold">
                    <Banknote className="w-4 h-4 text-emerald-600" /> Efectivo Neto en Caja
                  </span>
                  <span className="font-mono font-black text-slate-900 text-base">
                    {formatCurrency(shiftReport.cashNetInDrawer)}
                  </span>
                </div>

                <div className="flex items-center justify-between text-sm py-1.5">
                  <span className="flex items-center gap-2.5 text-slate-700 font-semibold">
                    <Smartphone className="w-4 h-4 text-purple-600" /> Billeteras (Yape / Plin)
                  </span>
                  <span className="font-mono font-black text-slate-900 text-base">
                    {formatCurrency(shiftReport.yapePlinTotal)}
                  </span>
                </div>

                <div className="flex items-center justify-between text-sm py-1.5">
                  <span className="flex items-center gap-2.5 text-slate-700 font-semibold">
                    <CreditCard className="w-4 h-4 text-blue-600" /> Tarjetas Débito / Crédito
                  </span>
                  <span className="font-mono font-black text-slate-900 text-base">
                    {formatCurrency(shiftReport.cardTotal)}
                  </span>
                </div>

                <div className="flex items-center justify-between text-sm py-1.5">
                  <span className="flex items-center gap-2.5 text-slate-700 font-semibold">
                    <Landmark className="w-4 h-4 text-amber-600" /> Transferencias B2B
                  </span>
                  <span className="font-mono font-black text-slate-900 text-base">
                    {formatCurrency(shiftReport.bankTransferTotal)}
                  </span>
                </div>
              </div>
            </div>

            <Link
              href="/reportes"
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm transition-colors shadow-sm"
            >
              <span>Ver Auditoría & Reportes Completos</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>

        {/* Fila Secundaria (12 cols): Últimas Transacciones + Alertas de Reposición */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          {/* Izquierda (8 cols): Feed Transaccional Reciente */}
          <div className="xl:col-span-8 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <div>
                <h2 className="text-base sm:text-lg font-black text-slate-900 tracking-tight flex items-center gap-2.5">
                  <Receipt className="w-5 h-5 text-amber-600" />
                  <span>Últimas Transacciones Registradas</span>
                </h2>
                <p className="text-sm text-slate-600 mt-0.5">
                  Comprobantes reales emitidos en mostrador y delivery ({periodMeta.label}).
                </p>
              </div>

              <Link
                href="/reportes"
                className="text-sm font-bold text-amber-700 hover:text-amber-800 inline-flex items-center gap-1"
              >
                <span>Ver historial completo</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-600 font-extrabold uppercase tracking-wider text-xs">
                    <th className="py-3 px-3">Comprobante</th>
                    <th className="py-3 px-3">Fecha / Hora</th>
                    <th className="py-3 px-3">Canal</th>
                    <th className="py-3 px-3">Cliente</th>
                    <th className="py-3 px-3">Pago</th>
                    <th className="py-3 px-3 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {isLoadingPeriod ? (
                    <tr>
                      <td colSpan={6} className="py-10 px-3 text-center text-sm text-slate-500">
                        Cargando comprobantes desde PostgreSQL...
                      </td>
                    </tr>
                  ) : receipts.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 px-3 text-center text-sm text-slate-500">
                        {`Aún no se han emitido comprobantes en ${periodMeta.label.toLowerCase()}.`}
                      </td>
                    </tr>
                  ) : (
                    receipts.slice(0, 6).map((rec) => (
                      <tr key={rec.id} className="hover:bg-slate-50 transition-colors">
                        <td className="py-3.5 px-3 whitespace-nowrap">
                          <span className="font-mono font-bold text-slate-900 block">
                            {rec.receiptNumber}
                          </span>
                          <span className="text-xs uppercase font-bold text-slate-500">
                            {rec.receiptType}
                          </span>
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap font-mono text-xs text-slate-600">
                          {formatDatePeru(rec.issuedAt)}
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                              rec.orderType === "pos"
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : "bg-purple-50 text-purple-700 border-purple-200"
                            }`}
                          >
                            {rec.orderType === "pos" ? "Mostrador" : "Delivery"}
                          </span>
                        </td>
                        <td className="py-3.5 px-3 font-semibold text-slate-800">
                          {rec.customerName}
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap">
                          <span className="text-xs font-bold text-slate-700 bg-slate-100 px-2 py-1 rounded-md border border-slate-200">
                            {formatPaymentMethodLabel(rec.paymentMethod)}
                          </span>
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono font-black text-slate-900 whitespace-nowrap">
                          {formatCurrency(rec.total)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Derecha (4 cols): Alertas de Reposición Inmediata */}
          <div className="xl:col-span-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between space-y-4">
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                <div>
                  <h2 className="text-base sm:text-lg font-black text-slate-900 tracking-tight flex items-center gap-2">
                    <AlertTriangle className="w-5 h-5 text-amber-600" />
                    <span>Alertas de Reposición</span>
                  </h2>
                  <p className="text-sm text-slate-600 mt-0.5">
                    Productos bajo stock mínimo actual.
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-full text-xs font-black font-mono bg-rose-50 text-rose-700 border border-rose-200">
                  {criticalStockItems.length}
                </span>
              </div>

              {isLoadingBase ? (
                <p className="py-8 text-center text-sm text-slate-500">
                  Verificando niveles de inventario...
                </p>
              ) : criticalStockItems.length === 0 ? (
                <div className="py-8 text-center space-y-2">
                  <CheckCircle2 className="w-10 h-10 mx-auto text-emerald-500" />
                  <p className="text-sm font-bold text-slate-800">Inventario saludable</p>
                  <p className="text-sm text-slate-500">
                    Todos los productos se encuentran por encima de su stock mínimo.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {criticalStockItems.slice(0, 5).map((item) => {
                    const isCritical = item.urgency === "critical";
                    return (
                      <div
                        key={item.productId}
                        className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 ${
                          isCritical
                            ? "bg-rose-50/60 border-rose-200"
                            : "bg-amber-50/60 border-amber-200"
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900 truncate">
                            {item.productName}
                          </p>
                          <p className="text-xs text-slate-600 mt-0.5">
                            {item.categoryName} · Sugerido:{" "}
                            <strong className="font-mono text-slate-800">
                              +{item.suggestedBuyQty} unid.
                            </strong>
                          </p>
                        </div>
                        <div className="text-right flex-shrink-0">
                          <span
                            className={`inline-block px-2.5 py-1 rounded-lg font-mono font-black text-sm border ${
                              isCritical
                                ? "bg-rose-100 text-rose-800 border-rose-300"
                                : "bg-amber-100 text-amber-900 border-amber-300"
                            }`}
                          >
                            {item.currentStock} / {item.minStockAlert}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <Link
              href="/inventario"
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-sm transition-colors shadow-sm"
            >
              <span>Gestionar Stock en Inventario</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </div>
    </AdminLayoutShell>
  );
}
