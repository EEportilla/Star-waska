"use client";

import { useState, useMemo, useEffect, useRef } from "react";
import {
  ReportPeriod,
  ShiftReport,
  ProductRotationItem,
  HistoricalReceipt,
  createEmptyShiftReport,
  getShiftReportFromDb,
  getHistoricalReceiptsFromDb,
  getProductRotationFromDb,
  buildRestockSuggestionsFromProducts,
} from "@/lib/services/reporting-service";
import { getProducts, getCategories } from "@/lib/services/catalog-service";
import { getCurrentUserProfile } from "@/lib/services/auth-service";
import { getActiveDeliveryOrders } from "@/lib/services/delivery-service";
import { getCashShiftsHistory } from "@/lib/services/cash-shift-service";
import { cancelPosOrder } from "@/lib/services/pos-service";
import { CashShiftRecord, Category, Order, Product, UserRole } from "@/types";
import { ReportsHeader } from "@/components/reports/ReportsHeader";
import { CashRegisterShiftCard } from "@/components/reports/CashRegisterShiftCard";
import { ProductRotationTable } from "@/components/reports/ProductRotationTable";
import { RestockReportCard } from "@/components/reports/RestockReportCard";
import { ReceiptsHistoryTable } from "@/components/reports/ReceiptsHistoryTable";
import { CheckCircle2, Loader2 } from "lucide-react";
import { AdminLayoutShell } from "@/components/navigation/AdminLayoutShell";

export default function ReportsPage() {
  const [selectedPeriod, setSelectedPeriod] = useState<ReportPeriod>("today");
  const [activeTab, setActiveTab] = useState<"summary" | "rotation" | "restock" | "receipts">("summary");

  const [shiftReport, setShiftReport] = useState<ShiftReport>(() =>
    createEmptyShiftReport("today")
  );
  const [receipts, setReceipts] = useState<HistoricalReceipt[]>([]);
  const [rotationItems, setRotationItems] = useState<ProductRotationItem[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [deliveries, setDeliveries] = useState<Order[]>([]);
  const [cashShifts, setCashShifts] = useState<CashShiftRecord[]>([]);
  const [activeUserName, setActiveUserName] = useState<string | undefined>(undefined);
  const [activeUserRole, setActiveUserRole] = useState<UserRole | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [isLoadingPeriod, setIsLoadingPeriod] = useState(true);
  const [notification, setNotification] = useState<string | null>(null);

  const requestIdRef = useRef(0);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const printTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
      if (printTimerRef.current) {
        clearTimeout(printTimerRef.current);
      }
    };
  }, []);

  // Cargar inventario real, despachos activos y perfil autenticado una vez al montar
  useEffect(() => {
    let isMounted = true;
    async function loadInitialContext() {
      try {
        const [fetchedProducts, fetchedCategories, fetchedDeliveries, fetchedShifts, userSession] =
          await Promise.all([
            getProducts({ includeCost: true, allowMockFallback: false }),
            getCategories({ allowMockFallback: false }),
            getActiveDeliveryOrders(100),
            getCashShiftsHistory(30),
            getCurrentUserProfile(),
          ]);
        if (!isMounted) return;
        setProducts(fetchedProducts);
        setCategories(fetchedCategories);
        setDeliveries(fetchedDeliveries);
        setCashShifts(fetchedShifts);
        const resolvedName =
          userSession.profile?.full_name || userSession.user?.email?.split("@")[0];
        setActiveUserName(resolvedName);
        setActiveUserRole(userSession.role);
      } catch (err) {
        console.warn("Error al cargar contexto inicial de reportes:", err);
      }
    }
    loadInitialContext();
    return () => {
      isMounted = false;
    };
  }, []);

  // Recargar arqueo, rotación y comprobantes reales cuando cambia el periodo (America/Lima)
  useEffect(() => {
    const currentRequestId = ++requestIdRef.current;

    async function loadPeriodReports() {
      setIsLoadingPeriod(true);
      try {
        const [reportData, receiptsData, rotationData] = await Promise.all([
          getShiftReportFromDb(selectedPeriod, activeUserName),
          getHistoricalReceiptsFromDb(selectedPeriod, 200),
          getProductRotationFromDb(selectedPeriod),
        ]);

        if (requestIdRef.current !== currentRequestId) return;

        setShiftReport(reportData);
        setReceipts(receiptsData);
        setRotationItems(rotationData);
      } catch (err) {
        console.warn("Error al cargar reportes del periodo:", err);
      } finally {
        if (requestIdRef.current === currentRequestId) {
          setIsLoadingPeriod(false);
        }
      }
    }

    loadPeriodReports();

    return () => {
      requestIdRef.current++;
    };
  }, [selectedPeriod, activeUserName, reloadNonce]);

  const restockSuggestions = useMemo(
    () => buildRestockSuggestionsFromProducts(products, categories),
    [products, categories]
  );

  const criticalStockCount = useMemo(
    () => restockSuggestions.filter((s) => s.urgency === "critical" || s.urgency === "warning").length,
    [restockSuggestions]
  );

  const activeDeliveriesCount = useMemo(
    () =>
      deliveries.filter(
        (o) => o.status === "pending" || o.status === "preparing" || o.status === "in_transit"
      ).length,
    [deliveries]
  );

  const triggerToast = (msg: string) => {
    setNotification(msg);
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = setTimeout(() => {
      setNotification((curr) => (curr === msg ? null : curr));
    }, 3000);
  };

  const handlePrintShift = () => {
    window.print();
  };

  const handleGeneratePurchaseOrder = () => {
    if (restockSuggestions.length === 0) {
      triggerToast("No hay productos pendientes de reposición en este momento.");
      return;
    }
    triggerToast(
      `Lista de compra preparada con ${restockSuggestions.length} producto(s) críticos/preventivos.`
    );
  };

  const handleReprintReceipt = (receipt: HistoricalReceipt) => {
    triggerToast(`Preparando impresión para comprobante ${receipt.receiptNumber}.`);
    if (printTimerRef.current) {
      clearTimeout(printTimerRef.current);
    }
    printTimerRef.current = setTimeout(() => {
      printTimerRef.current = null;
      window.print();
    }, 300);
  };

  return (
    <AdminLayoutShell
      criticalStockCount={criticalStockCount}
      activeDeliveriesCount={activeDeliveriesCount}
    >
      {/* Toast */}
      {notification && (
        <div
          role="status"
          className="fixed top-5 left-1/2 -translate-x-1/2 z-[60] bg-slate-900 text-white px-4 py-2.5 rounded-xl text-xs font-bold shadow-xl flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
          <span>{notification}</span>
        </div>
      )}

      {/* Main Container */}
      <div className="w-full space-y-6">
        {/* Header */}
        <ReportsHeader
          selectedPeriod={selectedPeriod}
          activeTab={activeTab}
          onSelectPeriod={setSelectedPeriod}
          onSelectTab={setActiveTab}
          onPrintShiftReport={handlePrintShift}
        />

        {isLoadingPeriod && (
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 bg-white border border-slate-200 rounded-xl px-4 py-2.5 shadow-sm">
            <Loader2 className="w-4 h-4 animate-spin text-amber-600" />
            <span>Consultando datos reales de PostgreSQL (zona horaria America/Lima)...</span>
          </div>
        )}

        {/* Tab 1: Summary / Cash Register Shift Closeout */}
        {activeTab === "summary" && (
          <CashRegisterShiftCard report={shiftReport} cashShifts={cashShifts} />
        )}

        {/* Tab 2: Brand & Product Rotation Ranking */}
        {activeTab === "rotation" && <ProductRotationTable rotationItems={rotationItems} />}

        {/* Tab 3: Restock Purchase Planning */}
        {activeTab === "restock" && (
          <RestockReportCard
            suggestions={restockSuggestions}
            onGeneratePurchaseOrder={handleGeneratePurchaseOrder}
          />
        )}

        {/* Tab 4: Historical Receipts Ledger */}
        {activeTab === "receipts" && (
          <ReceiptsHistoryTable
            receipts={receipts}
            canCancelPos={activeUserRole === "admin"}
            onReprintReceipt={handleReprintReceipt}
            onCancelPosOrder={async (receipt, reason) => {
              const res = await cancelPosOrder(receipt.orderId, reason);
              if (!res.success) {
                return { success: false, error: res.error };
              }
              const [updatedProducts, updatedShifts] = await Promise.all([
                getProducts({ includeCost: true, allowMockFallback: false }),
                getCashShiftsHistory(30),
              ]);
              setProducts(updatedProducts);
              setCashShifts(updatedShifts);
              setReloadNonce((n) => n + 1);
              triggerToast(
                `Venta ${receipt.orderNumber} anulada. Se devolvieron ${res.unitsRestored ?? 0} unidad(es) al stock y Kardex.`
              );
              return { success: true };
            }}
          />
        )}
      </div>
    </AdminLayoutShell>
  );
}
