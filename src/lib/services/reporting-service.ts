import { formatCurrency } from "@/lib/utils";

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
  ticketsCount: number;
  boletasCount: number;
  facturasCount: number;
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
  grossProfit: number;
  rotationLevel: "high" | "medium" | "low";
}

export interface RestockSuggestionItem {
  productId: string;
  productName: string;
  categoryName: string;
  currentStock: number;
  minStockAlert: number;
  deficit: number;
  suggestedBuyQty: number; // Lote mínimo de reposición
  unitCost: number;
  estimatedInvestment: number;
  urgency: "critical" | "warning" | "optimal";
}

export interface HistoricalReceipt {
  id: string;
  receiptNumber: string;
  orderNumber: string;
  receiptType: "ticket" | "boleta" | "factura";
  orderType: "pos" | "delivery";
  customerName: string;
  customerDoc?: string;
  total: number;
  paymentMethod: "cash" | "yape" | "plin" | "card";
  issuedAt: string;
  cashierName: string;
}

export const INITIAL_HISTORICAL_RECEIPTS: HistoricalReceipt[] = [
  {
    id: "rec-001",
    receiptNumber: "TKT-20260912-8921",
    orderNumber: "ORD-20260912-1038",
    receiptType: "ticket",
    orderType: "pos",
    customerName: "Cliente Mostrador",
    total: 34.0,
    paymentMethod: "cash",
    issuedAt: new Date(Date.now() - 1000 * 60 * 180).toISOString(),
    cashierName: "Efraín Portilla (Cajero 01)",
  },
  {
    id: "rec-002",
    receiptNumber: "BOL-20260912-8922",
    orderNumber: "ORD-20260912-1039",
    receiptType: "boleta",
    orderType: "pos",
    customerName: "Juan Pérez Ramos",
    customerDoc: "45892134",
    total: 79.8,
    paymentMethod: "yape",
    issuedAt: new Date(Date.now() - 1000 * 60 * 140).toISOString(),
    cashierName: "Efraín Portilla (Cajero 01)",
  },
  {
    id: "rec-003",
    receiptNumber: "TKT-20260912-8923",
    orderNumber: "ORD-20260912-1040",
    receiptType: "ticket",
    orderType: "pos",
    customerName: "Cliente Mostrador",
    total: 42.0,
    paymentMethod: "card",
    issuedAt: new Date(Date.now() - 1000 * 60 * 90).toISOString(),
    cashierName: "Efraín Portilla (Cajero 01)",
  },
  {
    id: "rec-004",
    receiptNumber: "FAC-20260912-8924",
    orderNumber: "ORD-20260912-1041",
    receiptType: "factura",
    orderType: "pos",
    customerName: "Restobar Huancayo S.A.C.",
    customerDoc: "20601234567",
    total: 238.0,
    paymentMethod: "card",
    issuedAt: new Date(Date.now() - 1000 * 60 * 45).toISOString(),
    cashierName: "Efraín Portilla (Cajero 01)",
  },
  {
    id: "rec-005",
    receiptNumber: "TKT-20260912-8925",
    orderNumber: "ORD-20260912-1042",
    receiptType: "ticket",
    orderType: "delivery",
    customerName: "Carlos Mendoza",
    customerDoc: "987654321",
    total: 83.9,
    paymentMethod: "cash",
    issuedAt: new Date(Date.now() - 1000 * 60 * 25).toISOString(),
    cashierName: "Despacho Web",
  },
  {
    id: "rec-006",
    receiptNumber: "BOL-20260912-8926",
    orderNumber: "ORD-20260912-1043",
    receiptType: "boleta",
    orderType: "delivery",
    customerName: "María Fernández",
    customerDoc: "978112233",
    total: 57.0,
    paymentMethod: "yape",
    issuedAt: new Date(Date.now() - 1000 * 60 * 10).toISOString(),
    cashierName: "Despacho Web",
  },
];

export const INITIAL_PRODUCT_ROTATION: ProductRotationItem[] = [
  {
    productId: "prod-001",
    productName: "Cerveza Pilsen Callao 630ml",
    categoryName: "Cervezas",
    barcode: "7750243000101",
    unitsSold: 38,
    unitPrice: 8.5,
    totalRevenue: 323.0,
    costPrice: 6.0,
    grossProfit: 95.0,
    rotationLevel: "high",
  },
  {
    productId: "prod-002",
    productName: "Cerveza Cusqueña Dorada 620ml",
    categoryName: "Cervezas",
    barcode: "7750243000102",
    unitsSold: 28,
    unitPrice: 9.5,
    totalRevenue: 266.0,
    costPrice: 7.0,
    grossProfit: 70.0,
    rotationLevel: "high",
  },
  {
    productId: "prod-005",
    productName: "Pisco Quebranta Tabernero 750ml",
    categoryName: "Licores & Destilados",
    barcode: "7750243000201",
    unitsSold: 14,
    unitPrice: 39.9,
    totalRevenue: 558.6,
    costPrice: 29.0,
    grossProfit: 152.6,
    rotationLevel: "high",
  },
  {
    productId: "prod-003",
    productName: "Cerveza Corona Extra Six Pack",
    categoryName: "Cervezas",
    barcode: "7750243000103",
    unitsSold: 12,
    unitPrice: 38.0,
    totalRevenue: 456.0,
    costPrice: 29.0,
    grossProfit: 108.0,
    rotationLevel: "medium",
  },
  {
    productId: "prod-009",
    productName: "Chilcano de Pisco Listo 275ml",
    categoryName: "Cócteles Listos",
    barcode: "7750243000301",
    unitsSold: 18,
    unitPrice: 12.0,
    totalRevenue: 216.0,
    costPrice: 8.5,
    grossProfit: 63.0,
    rotationLevel: "medium",
  },
  {
    productId: "prod-011",
    productName: "Coca Cola Regular 1.5L",
    categoryName: "Refrescos & Bebidas",
    barcode: "7750243000401",
    unitsSold: 22,
    unitPrice: 7.5,
    totalRevenue: 165.0,
    costPrice: 5.2,
    grossProfit: 50.6,
    rotationLevel: "medium",
  },
  {
    productId: "prod-006",
    productName: "Whisky Johnnie Walker Black 750ml",
    categoryName: "Licores & Destilados",
    barcode: "7750243000202",
    unitsSold: 4,
    unitPrice: 119.0,
    totalRevenue: 476.0,
    costPrice: 92.0,
    grossProfit: 108.0,
    rotationLevel: "low",
  },
  {
    productId: "prod-014",
    productName: "Papas Lays Clásicas Familiar 160g",
    categoryName: "Botanas & Snacks",
    barcode: "7750243000501",
    unitsSold: 16,
    unitPrice: 8.5,
    totalRevenue: 136.0,
    costPrice: 6.0,
    grossProfit: 40.0,
    rotationLevel: "medium",
  },
];

export const INITIAL_RESTOCK_SUGGESTIONS: RestockSuggestionItem[] = [
  {
    productId: "prod-016",
    productName: "Maní Salado Karinto 100g",
    categoryName: "Botanas & Snacks",
    currentStock: 0,
    minStockAlert: 10,
    deficit: 10,
    suggestedBuyQty: 40, // 1 caja x 40
    unitCost: 2.5,
    estimatedInvestment: 100.0,
    urgency: "critical",
  },
  {
    productId: "prod-015",
    productName: "Doritos Mega Queso 180g",
    categoryName: "Botanas & Snacks",
    currentStock: 2,
    minStockAlert: 8,
    deficit: 6,
    suggestedBuyQty: 30, // 1 caja x 30
    unitCost: 6.5,
    estimatedInvestment: 195.0,
    urgency: "critical",
  },
  {
    productId: "prod-004",
    productName: "Cerveza Stella Artois Six Pack",
    categoryName: "Cervezas",
    currentStock: 4,
    minStockAlert: 5,
    deficit: 1,
    suggestedBuyQty: 15, // 15 six packs
    unitCost: 32.0,
    estimatedInvestment: 480.0,
    urgency: "warning",
  },
  {
    productId: "prod-003",
    productName: "Cerveza Corona Extra Six Pack",
    categoryName: "Cervezas",
    currentStock: 8,
    minStockAlert: 5,
    deficit: 0,
    suggestedBuyQty: 20, // Reabastecimiento preventivo
    unitCost: 29.0,
    estimatedInvestment: 580.0,
    urgency: "optimal",
  },
];

export function getCalculatedShiftReport(receipts: HistoricalReceipt[]): ShiftReport {
  let totalSales = 0;
  let totalPosSales = 0;
  let totalDeliverySales = 0;
  let cashReceived = 0;
  let cashChangeGiven = 0;
  let yapePlinTotal = 0;
  let cardTotal = 0;
  let ticketsCount = 0;
  let boletasCount = 0;
  let facturasCount = 0;

  receipts.forEach((r) => {
    totalSales += r.total;

    if (r.orderType === "pos") totalPosSales += r.total;
    else totalDeliverySales += r.total;

    if (r.paymentMethod === "cash") {
      cashReceived += r.total;
    } else if (r.paymentMethod === "yape" || r.paymentMethod === "plin") {
      yapePlinTotal += r.total;
    } else if (r.paymentMethod === "card") {
      cardTotal += r.total;
    }

    if (r.receiptType === "ticket") ticketsCount++;
    else if (r.receiptType === "boleta") boletasCount++;
    else if (r.receiptType === "factura") facturasCount++;
  });

  return {
    shiftDate: new Date().toISOString(),
    cashierName: "Efraín Portilla (Cajero 01)",
    shiftName: "Turno Tarde / Noche (14:00 - 23:00)",
    totalSales,
    totalOrdersCount: receipts.length,
    totalPosSales,
    totalDeliverySales,
    cashReceived,
    cashChangeGiven,
    cashNetInDrawer: cashReceived - cashChangeGiven,
    yapePlinTotal,
    cardTotal,
    ticketsCount,
    boletasCount,
    facturasCount,
  };
}
