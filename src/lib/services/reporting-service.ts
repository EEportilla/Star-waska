import { createClient } from "@/lib/supabase/client";
import { Category, PaymentMethod, Product } from "@/types";
import { roundMoney, UNITS_PER_CASE } from "@/lib/pricing";

export type ReportPeriod = "shift" | "today" | "week" | "month";

export interface PeruPeriodRange {
  period: ReportPeriod;
  label: string;
  startIso: string;
  endExclusiveIso: string;
  referenceDateIso: string;
}

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cash: "Efectivo",
  yape: "Yape",
  plin: "Plin",
  card: "Tarjeta POS",
  bank_transfer: "Transferencia B2B",
  credit_30_days: "Crédito 30 días",
};

export function formatPaymentMethodLabel(method: PaymentMethod | string): string {
  if (method in PAYMENT_METHOD_LABELS) {
    return PAYMENT_METHOD_LABELS[method as PaymentMethod];
  }
  return method.replace(/_/g, " ");
}

async function withTimeout<T>(promise: PromiseLike<T>, ms: number, timeoutMessage: string): Promise<T> {
  let timerId: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timerId = setTimeout(() => reject(new Error(timeoutMessage)), ms);
  });

  try {
    return await Promise.race([Promise.resolve(promise), timeoutPromise]);
  } finally {
    if (timerId !== undefined) {
      clearTimeout(timerId);
    }
  }
}

export interface ShiftReport {
  shiftDate: string;
  cashierName: string;
  shiftName: string;
  totalSales: number;
  totalOrdersCount: number;
  totalPosSales: number;
  totalDeliverySales: number;
  cashReceived: number;
  cashChangeGiven: number;
  cashNetInDrawer: number;
  yapePlinTotal: number;
  cardTotal: number;
  bankTransferTotal: number;
  ticketsCount: number;
  boletasCount: number;
  facturasCount: number;
  totalReceiptsCount: number;
}

export interface ProductRotationItem {
  productId: string;
  productName: string;
  categoryName: string;
  barcode: string;
  unitsSold: number;
  unitPrice: number;
  totalRevenue: number;
  costPrice: number;
  totalCost: number;
  grossProfit: number;
  marginPercent: number;
  rotationLevel: "high" | "medium" | "low";
}

export interface RestockSuggestionItem {
  productId: string;
  productName: string;
  categoryName: string;
  currentStock: number;
  minStockAlert: number;
  deficit: number;
  suggestedBuyQty: number;
  unitCost: number;
  estimatedInvestment: number;
  urgency: "critical" | "warning" | "optimal";
}

export interface HistoricalReceipt {
  id: string;
  orderId: string;
  orderStatus: "delivered" | "cancelled";
  receiptNumber: string;
  orderNumber: string;
  receiptType: "ticket" | "boleta" | "factura";
  orderType: "pos" | "delivery";
  customerName: string;
  customerDoc?: string;
  total: number;
  amountPaid: number;
  changeGiven: number;
  paymentMethod: PaymentMethod;
  issuedAt: string;
  cashierName: string;
}

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

function formatYmdUtc(date: Date): string {
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`;
}

function addCalendarDays(year: number, month: number, day: number, deltaDays: number): string {
  const shifted = new Date(Date.UTC(year, month - 1, day + deltaDays));
  return formatYmdUtc(shifted);
}

function getPeruNowParts(now: Date = new Date()): {
  year: number;
  month: number;
  day: number;
  hour: number;
} {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Lima",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
  });

  const parts = formatter.formatToParts(now);
  const getPart = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((p) => p.type === type)?.value || "0");

  const rawHour = getPart("hour");
  return {
    year: getPart("year"),
    month: getPart("month"),
    day: getPart("day"),
    hour: rawHour === 24 ? 0 : rawHour,
  };
}

/**
 * Calcula intervalos semiabiertos [startIso, endExclusiveIso) exactos en America/Lima (UTC-5 fijo)
 * convertidos a ISO UTC para filtrar columnas TIMESTAMPTZ en PostgreSQL sin desfases ni brechas sub-ms.
 */
export function getPeruPeriodRange(period: ReportPeriod, now: Date = new Date()): PeruPeriodRange {
  const { year, month, day, hour } = getPeruNowParts(now);
  const todayStr = `${year}-${pad2(month)}-${pad2(day)}`;
  const tomorrowStr = addCalendarDays(year, month, day, 1);

  if (period === "shift") {
    let startLima: string;
    let endExclusiveLima: string;
    let label: string;

    if (hour >= 6 && hour < 14) {
      startLima = `${todayStr}T06:00:00.000-05:00`;
      endExclusiveLima = `${todayStr}T14:00:00.000-05:00`;
      label = "Turno Mañana (06:00 - 14:00)";
    } else if (hour >= 14 && hour < 23) {
      startLima = `${todayStr}T14:00:00.000-05:00`;
      endExclusiveLima = `${todayStr}T23:00:00.000-05:00`;
      label = "Turno Tarde / Noche (14:00 - 23:00)";
    } else if (hour >= 23) {
      startLima = `${todayStr}T23:00:00.000-05:00`;
      endExclusiveLima = `${tomorrowStr}T06:00:00.000-05:00`;
      label = "Turno Madrugada (23:00 - 06:00)";
    } else {
      const yesterdayStr = addCalendarDays(year, month, day, -1);
      startLima = `${yesterdayStr}T23:00:00.000-05:00`;
      endExclusiveLima = `${todayStr}T06:00:00.000-05:00`;
      label = "Turno Madrugada (23:00 - 06:00)";
    }

    return {
      period,
      label,
      startIso: new Date(startLima).toISOString(),
      endExclusiveIso: new Date(endExclusiveLima).toISOString(),
      referenceDateIso: now.toISOString(),
    };
  }

  if (period === "today") {
    return {
      period,
      label: "Día Completo (00:00 - 23:59)",
      startIso: new Date(`${todayStr}T00:00:00.000-05:00`).toISOString(),
      endExclusiveIso: new Date(`${tomorrowStr}T00:00:00.000-05:00`).toISOString(),
      referenceDateIso: now.toISOString(),
    };
  }

  if (period === "week") {
    const startStr = addCalendarDays(year, month, day, -6);
    return {
      period,
      label: "Últimos 7 Días (America/Lima)",
      startIso: new Date(`${startStr}T00:00:00.000-05:00`).toISOString(),
      endExclusiveIso: new Date(`${tomorrowStr}T00:00:00.000-05:00`).toISOString(),
      referenceDateIso: now.toISOString(),
    };
  }

  const monthStartStr = `${year}-${pad2(month)}-01`;
  return {
    period,
    label: "Mes en Curso (America/Lima)",
    startIso: new Date(`${monthStartStr}T00:00:00.000-05:00`).toISOString(),
    endExclusiveIso: new Date(`${tomorrowStr}T00:00:00.000-05:00`).toISOString(),
    referenceDateIso: now.toISOString(),
  };
}

export function createEmptyShiftReport(period: ReportPeriod, cashierName = "Sin ventas en el periodo"): ShiftReport {
  const range = getPeruPeriodRange(period);
  return {
    shiftDate: range.referenceDateIso,
    cashierName,
    shiftName: range.label,
    totalSales: 0,
    totalOrdersCount: 0,
    totalPosSales: 0,
    totalDeliverySales: 0,
    cashReceived: 0,
    cashChangeGiven: 0,
    cashNetInDrawer: 0,
    yapePlinTotal: 0,
    cardTotal: 0,
    bankTransferTotal: 0,
    ticketsCount: 0,
    boletasCount: 0,
    facturasCount: 0,
    totalReceiptsCount: 0,
  };
}

const RECEIPTS_SELECT =
  "id, receipt_number, receipt_type, customer_doc, customer_name, snapshot_data, issued_at, order:orders!inner(id, order_number, order_type, total, status, cashier:profiles!orders_cashier_id_fkey(full_name), payment:payments(payment_method, amount_paid, change_given, status))";

const ORDERS_SHIFT_SELECT =
  "id, order_type, total, status, created_at, cashier:profiles!orders_cashier_id_fkey(full_name), payment:payments(payment_method, amount_paid, change_given, status)";

const ORDER_ITEMS_ROTATION_SELECT =
  "id, product_id, quantity, unit_price, subtotal, order:orders!inner(id, status, created_at, payment:payments(status)), product:products(id, name, barcode, price, cost_price, category:categories(name))";

function unwrapSingle<T>(value: T | T[] | null | undefined): T | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

/**
 * Consulta comprobantes reales emitidos en el periodo (America/Lima) con límite controlado.
 * Nunca inyecta comprobantes mock cuando no hay registros.
 */
export async function getHistoricalReceiptsFromDb(
  period: ReportPeriod = "month",
  limit = 200
): Promise<HistoricalReceipt[]> {
  const range = getPeruPeriodRange(period);

  try {
    const supabase = createClient();
    const query = supabase
      .from("receipts")
      .select(RECEIPTS_SELECT)
      .in("order.status", ["delivered", "cancelled"])
      .gte("issued_at", range.startIso)
      .lt("issued_at", range.endExclusiveIso)
      .order("issued_at", { ascending: false })
      .limit(limit);

    const { data, error } = await withTimeout(
      query,
      6000,
      "Tiempo de espera agotado al consultar comprobantes."
    );

    if (error || !data) {
      console.warn("Error al consultar comprobantes en Supabase:", error?.message);
      return [];
    }

    const validRows = (data as unknown as Record<string, unknown>[]).filter((row) => {
      const orderObj = unwrapSingle(
        row.order as Record<string, unknown> | Record<string, unknown>[] | null
      );
      const paymentObj = unwrapSingle(
        orderObj?.payment as Record<string, unknown> | Record<string, unknown>[] | null
      );
      if (orderObj?.status === "cancelled") {
        return !paymentObj || paymentObj.status === "refunded" || paymentObj.status === "completed";
      }
      return !paymentObj || paymentObj.status === "completed";
    });

    return validRows.map((row) => {
      const snapshot = (row.snapshot_data || {}) as Record<string, unknown>;
      const orderObj = unwrapSingle(row.order as Record<string, unknown> | Record<string, unknown>[] | null);
      const cashierObj = unwrapSingle(
        orderObj?.cashier as Record<string, unknown> | Record<string, unknown>[] | null
      );
      const paymentObj = unwrapSingle(
        orderObj?.payment as Record<string, unknown> | Record<string, unknown>[] | null
      );

      const total = Number(snapshot.total ?? orderObj?.total ?? 0);
      const amountPaid = Number(paymentObj?.amount_paid ?? snapshot.amount_paid ?? total);
      const changeGiven = Number(paymentObj?.change_given ?? snapshot.change_given ?? 0);
      const orderType = orderObj?.order_type === "delivery" ? "delivery" : "pos";
      const paymentMethod = (paymentObj?.payment_method ||
        snapshot.payment_method ||
        "cash") as PaymentMethod;

      return {
        id: String(row.id),
        orderId: String(orderObj?.id || ""),
        orderStatus: orderObj?.status === "cancelled" ? "cancelled" : "delivered",
        receiptNumber: String(row.receipt_number),
        orderNumber: String(snapshot.order_number || orderObj?.order_number || "ORD-N/A"),
        receiptType: (row.receipt_type as "ticket" | "boleta" | "factura") || "ticket",
        orderType,
        customerName: String(row.customer_name || "Cliente Mostrador"),
        customerDoc: row.customer_doc ? String(row.customer_doc) : undefined,
        total: roundMoney(total),
        amountPaid: roundMoney(amountPaid),
        changeGiven: roundMoney(changeGiven),
        paymentMethod,
        issuedAt: String(row.issued_at),
        cashierName: cashierObj?.full_name
          ? String(cashierObj.full_name)
          : orderType === "delivery"
          ? "Despacho Web"
          : "Caja Mostrador",
      };
    });
  } catch (err) {
    console.warn("Error al consultar comprobantes en Supabase:", err);
    return [];
  }
}

/**
 * Calcula el corte de caja real del periodo (America/Lima) exclusivamente sobre órdenes
 * entregadas/concluidas con pagos completados (excluye canceladas y delivery sin cobrar).
 */
export async function getShiftReportFromDb(
  period: ReportPeriod = "shift",
  fallbackCashierName?: string
): Promise<ShiftReport> {
  const range = getPeruPeriodRange(period);

  try {
    const supabase = createClient();

    const ordersQuery = supabase
      .from("orders")
      .select(ORDERS_SHIFT_SELECT)
      .eq("status", "delivered")
      .gte("created_at", range.startIso)
      .lt("created_at", range.endExclusiveIso)
      .order("created_at", { ascending: false })
      .limit(500);

    const receiptsCountQuery = supabase
      .from("receipts")
      .select("receipt_type, order:orders!inner(status, payment:payments(status))")
      .eq("order.status", "delivered")
      .gte("issued_at", range.startIso)
      .lt("issued_at", range.endExclusiveIso)
      .limit(500);

    const [ordersRes, receiptsRes] = await withTimeout(
      Promise.all([ordersQuery, receiptsCountQuery]),
      6000,
      "Tiempo de espera agotado al calcular el arqueo."
    );

    if (ordersRes.error) {
      console.warn("Error al consultar órdenes para arqueo:", ordersRes.error.message);
      return createEmptyShiftReport(period, fallbackCashierName);
    }

    let totalSales = 0;
    let totalOrdersCount = 0;
    let totalPosSales = 0;
    let totalDeliverySales = 0;
    let cashReceived = 0;
    let cashChangeGiven = 0;
    let yapePlinTotal = 0;
    let cardTotal = 0;
    let bankTransferTotal = 0;
    const cashierNames = new Set<string>();

    const rows = (ordersRes.data || []) as unknown as Record<string, unknown>[];

    for (const ord of rows) {
      const paymentObj = unwrapSingle(
        ord.payment as Record<string, unknown> | Record<string, unknown>[] | null
      );

      // Solo contabilizar en caja ventas cuyo pago fue completado (evita contar delivery pendiente/fallido)
      if (!paymentObj || paymentObj.status !== "completed") {
        continue;
      }

      const orderTotal = Number(ord.total ?? 0);
      const orderType = ord.order_type === "delivery" ? "delivery" : "pos";
      const paymentMethod = String(paymentObj.payment_method || "cash") as PaymentMethod;
      const amountPaid = Number(paymentObj.amount_paid ?? orderTotal);
      const changeGiven = Number(paymentObj.change_given ?? 0);

      totalOrdersCount++;
      totalSales = roundMoney(totalSales + orderTotal);

      if (orderType === "pos") {
        totalPosSales = roundMoney(totalPosSales + orderTotal);
      } else {
        totalDeliverySales = roundMoney(totalDeliverySales + orderTotal);
      }

      if (paymentMethod === "cash") {
        cashReceived = roundMoney(cashReceived + amountPaid);
        cashChangeGiven = roundMoney(cashChangeGiven + changeGiven);
      } else if (paymentMethod === "yape" || paymentMethod === "plin") {
        yapePlinTotal = roundMoney(yapePlinTotal + orderTotal);
      } else if (paymentMethod === "card") {
        cardTotal = roundMoney(cardTotal + orderTotal);
      } else if (paymentMethod === "bank_transfer" || paymentMethod === "credit_30_days") {
        bankTransferTotal = roundMoney(bankTransferTotal + orderTotal);
      }

      const cashierObj = unwrapSingle(
        ord.cashier as Record<string, unknown> | Record<string, unknown>[] | null
      );
      if (cashierObj?.full_name) {
        cashierNames.add(String(cashierObj.full_name));
      }
    }

    let ticketsCount = 0;
    let boletasCount = 0;
    let facturasCount = 0;

    if (!receiptsRes.error && receiptsRes.data) {
      for (const rec of receiptsRes.data as unknown as Record<string, unknown>[]) {
        const orderObj = unwrapSingle(
          rec.order as Record<string, unknown> | Record<string, unknown>[] | null
        );
        const paymentObj = unwrapSingle(
          orderObj?.payment as Record<string, unknown> | Record<string, unknown>[] | null
        );
        if (paymentObj && paymentObj.status !== "completed") continue;

        if (rec.receipt_type === "ticket") ticketsCount++;
        else if (rec.receipt_type === "boleta") boletasCount++;
        else if (rec.receipt_type === "factura") facturasCount++;
      }
    }

    let resolvedCashierName = fallbackCashierName || "Sin ventas registradas";
    if (cashierNames.size === 1) {
      resolvedCashierName = Array.from(cashierNames)[0];
    } else if (cashierNames.size > 1) {
      resolvedCashierName = `Múltiples cajeros (${cashierNames.size})`;
    }

    return {
      shiftDate: range.referenceDateIso,
      cashierName: resolvedCashierName,
      shiftName: range.label,
      totalSales,
      totalOrdersCount,
      totalPosSales,
      totalDeliverySales,
      cashReceived,
      cashChangeGiven,
      cashNetInDrawer: roundMoney(Math.max(0, cashReceived - cashChangeGiven)),
      yapePlinTotal,
      cardTotal,
      bankTransferTotal,
      ticketsCount,
      boletasCount,
      facturasCount,
      totalReceiptsCount: ticketsCount + boletasCount + facturasCount,
    };
  } catch (err) {
    console.warn("Error al calcular corte de caja:", err);
    return createEmptyShiftReport(period, fallbackCashierName);
  }
}

/**
 * Calcula ranking real de rotación de productos a partir de order_items de órdenes entregadas.
 */
export async function getProductRotationFromDb(
  period: ReportPeriod = "month"
): Promise<ProductRotationItem[]> {
  const range = getPeruPeriodRange(period);

  try {
    const supabase = createClient();
    const query = supabase
      .from("order_items")
      .select(ORDER_ITEMS_ROTATION_SELECT)
      .eq("order.status", "delivered")
      .gte("order.created_at", range.startIso)
      .lt("order.created_at", range.endExclusiveIso)
      .order("id", { ascending: false })
      .limit(1000);

    const { data, error } = await withTimeout(
      query,
      6000,
      "Tiempo de espera agotado al consultar rotación."
    );

    if (error || !data) {
      console.warn("Error al consultar rotación de productos:", error?.message);
      return [];
    }

    const aggregated = new Map<
      string,
      {
        productId: string;
        productName: string;
        categoryName: string;
        barcode: string;
        unitsSold: number;
        unitPrice: number;
        totalRevenue: number;
        costPrice: number;
        totalCost: number;
      }
    >();

    for (const row of data as unknown as Record<string, unknown>[]) {
      const orderObj = unwrapSingle(
        row.order as Record<string, unknown> | Record<string, unknown>[] | null
      );
      const paymentObj = unwrapSingle(
        orderObj?.payment as Record<string, unknown> | Record<string, unknown>[] | null
      );
      // Consistencia contable 1:1 con getShiftReportFromDb: solo órdenes con pago completado
      if (!paymentObj || paymentObj.status !== "completed") continue;

      const productObj = unwrapSingle(
        row.product as Record<string, unknown> | Record<string, unknown>[] | null
      );
      if (!productObj) continue;

      const categoryObj = unwrapSingle(
        productObj.category as Record<string, unknown> | Record<string, unknown>[] | null
      );

      const productId = String(row.product_id);
      const qty = Number(row.quantity ?? 0);
      const lineSubtotal = Number(row.subtotal ?? 0);
      const unitPrice = Number(productObj.price ?? row.unit_price ?? 0);
      const rawCost = Number(productObj.cost_price);
      const costPrice =
        productObj.cost_price !== null &&
        productObj.cost_price !== undefined &&
        Number.isFinite(rawCost) &&
        rawCost > 0
          ? roundMoney(rawCost)
          : roundMoney(unitPrice * 0.75);
      const lineCost = roundMoney(qty * costPrice);

      const existing = aggregated.get(productId);
      if (existing) {
        existing.unitsSold += qty;
        existing.totalRevenue = roundMoney(existing.totalRevenue + lineSubtotal);
        existing.totalCost = roundMoney(existing.totalCost + lineCost);
      } else {
        aggregated.set(productId, {
          productId,
          productName: String(productObj.name || "Producto"),
          categoryName: categoryObj?.name ? String(categoryObj.name) : "Sin categoría",
          barcode: productObj.barcode ? String(productObj.barcode) : "N/A",
          unitsSold: qty,
          unitPrice,
          totalRevenue: roundMoney(lineSubtotal),
          costPrice,
          totalCost: lineCost,
        });
      }
    }

    const sorted = Array.from(aggregated.values()).sort(
      (a, b) => b.unitsSold - a.unitsSold || b.totalRevenue - a.totalRevenue
    );

    const maxUnits = sorted[0]?.unitsSold || 0;

    return sorted.map((item) => {
      let rotationLevel: "high" | "medium" | "low" = "low";
      if (maxUnits > 0) {
        const ratio = item.unitsSold / maxUnits;
        if (ratio >= 0.6 || item.unitsSold >= 20) rotationLevel = "high";
        else if (ratio >= 0.25 || item.unitsSold >= 5) rotationLevel = "medium";
      }

      const grossProfit = roundMoney(item.totalRevenue - item.totalCost);
      const marginPercent =
        item.totalRevenue > 0
          ? roundMoney((grossProfit / item.totalRevenue) * 100)
          : 0;

      return {
        productId: item.productId,
        productName: item.productName,
        categoryName: item.categoryName,
        barcode: item.barcode,
        unitsSold: item.unitsSold,
        unitPrice: item.unitPrice,
        totalRevenue: item.totalRevenue,
        costPrice: item.costPrice,
        totalCost: item.totalCost,
        grossProfit,
        marginPercent,
        rotationLevel,
      };
    });
  } catch (err) {
    console.warn("Error al consultar rotación de productos:", err);
    return [];
  }
}

/**
 * Calcula sugerencias reales de compra/reposición directamente desde el catálogo de BD.
 */
export function buildRestockSuggestionsFromProducts(
  products: Product[],
  categories: Category[] = []
): RestockSuggestionItem[] {
  const categoryMap = new Map<string, string>(categories.map((c) => [c.id, c.name]));

  const suggestions: RestockSuggestionItem[] = [];

  for (const product of products) {
    if (product.is_active === false) continue;

    const currentStock = Number(product.current_stock ?? 0);
    const minStockAlert = Math.max(0, Number(product.min_stock_alert ?? 5));

    // Incluir productos en estado crítico, alerta o preventivo (<= 1.5x del mínimo)
    const preventiveThreshold = Math.ceil(minStockAlert * 1.5);
    if (currentStock > preventiveThreshold) continue;

    let urgency: "critical" | "warning" | "optimal";
    if (currentStock === 0 || currentStock <= Math.floor(minStockAlert * 0.5)) {
      urgency = "critical";
    } else if (currentStock <= minStockAlert) {
      urgency = "warning";
    } else {
      urgency = "optimal";
    }

    const deficit = Math.max(0, minStockAlert - currentStock);
    const targetStock = Math.max(minStockAlert * 3, UNITS_PER_CASE);
    const rawBuyQty = Math.max(UNITS_PER_CASE, targetStock - currentStock);
    // Redondear hacia arriba al múltiplo de caja (12 unidades)
    const suggestedBuyQty = Math.ceil(rawBuyQty / UNITS_PER_CASE) * UNITS_PER_CASE;

    const rawUnitCost = Number(product.cost_price);
    const unitCost =
      product.cost_price !== null &&
      product.cost_price !== undefined &&
      Number.isFinite(rawUnitCost) &&
      rawUnitCost > 0
        ? roundMoney(rawUnitCost)
        : roundMoney(Number(product.price) * 0.75);

    suggestions.push({
      productId: product.id,
      productName: product.name,
      categoryName: (product.category_id && categoryMap.get(product.category_id)) || "General",
      currentStock,
      minStockAlert,
      deficit,
      suggestedBuyQty,
      unitCost: roundMoney(unitCost),
      estimatedInvestment: roundMoney(suggestedBuyQty * unitCost),
      urgency,
    });
  }

  const urgencyWeight = { critical: 0, warning: 1, optimal: 2 };
  return suggestions.sort(
    (a, b) =>
      urgencyWeight[a.urgency] - urgencyWeight[b.urgency] ||
      b.deficit - a.deficit ||
      a.currentStock - b.currentStock
  );
}
