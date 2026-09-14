"use client";

import { useState, useMemo } from "react";
import { 
  getCalculatedShiftReport, 
  INITIAL_HISTORICAL_RECEIPTS, 
  INITIAL_PRODUCT_ROTATION, 
  INITIAL_RESTOCK_SUGGESTIONS,
  HistoricalReceipt 
} from "@/lib/services/reporting-service";
import { ReportsHeader } from "@/components/reports/ReportsHeader";
import { CashRegisterShiftCard } from "@/components/reports/CashRegisterShiftCard";
import { ProductRotationTable } from "@/components/reports/ProductRotationTable";
import { RestockReportCard } from "@/components/reports/RestockReportCard";
import { ReceiptsHistoryTable } from "@/components/reports/ReceiptsHistoryTable";
import { CheckCircle2 } from "lucide-react";

import { AdminNavbar } from "@/components/navigation/AdminNavbar";

export default function ReportsPage() {
  const [selectedPeriod, setSelectedPeriod] = useState<"shift" | "today" | "week" | "month">("shift");
  const [activeTab, setActiveTab] = useState<"summary" | "rotation" | "restock" | "receipts">("summary");

  const [receipts] = useState<HistoricalReceipt[]>(INITIAL_HISTORICAL_RECEIPTS);
  const [rotationItems] = useState(INITIAL_PRODUCT_ROTATION);
  const [restockSuggestions] = useState(INITIAL_RESTOCK_SUGGESTIONS);

  const [notification, setNotification] = useState<string | null>(null);

  const triggerToast = (msg: string) => {
    setNotification(msg);
    setTimeout(() => {
      setNotification((curr) => (curr === msg ? null : curr));
    }, 3000);
  };

  const shiftReport = useMemo(() => {
    return getCalculatedShiftReport(receipts);
  }, [receipts]);

  const handlePrintShift = () => {
    window.print();
  };

  const handleGeneratePurchaseOrder = () => {
    triggerToast("📋 Orden de compra sugerida enviada al módulo de compras.");
  };

  const handleReprintReceipt = (receipt: HistoricalReceipt) => {
    triggerToast(`🖨️ Enviando a impresora térmica: ${receipt.receiptNumber}`);
    setTimeout(() => {
      window.print();
    }, 500);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col justify-between select-none">
      <AdminNavbar />

      {/* Toast */}
      {notification && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-xl text-xs font-bold shadow-xl flex items-center gap-2 animate-in fade-in slide-in-from-top-2">
          <CheckCircle2 className="w-4 h-4 text-rose-400" />
          <span>{notification}</span>
        </div>
      )}

      {/* Main Container */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 w-full space-y-6">
        {/* Header */}
        <ReportsHeader
          selectedPeriod={selectedPeriod}
          activeTab={activeTab}
          onSelectPeriod={setSelectedPeriod}
          onSelectTab={setActiveTab}
          onPrintShiftReport={handlePrintShift}
        />

        {/* Tab 1: Summary / Cash Register Shift Closeout */}
        {activeTab === "summary" && (
          <CashRegisterShiftCard report={shiftReport} />
        )}

        {/* Tab 2: Brand & Product Rotation Ranking */}
        {activeTab === "rotation" && (
          <ProductRotationTable rotationItems={rotationItems} />
        )}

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
            onReprintReceipt={handleReprintReceipt}
          />
        )}
      </div>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-4 text-center text-xs text-slate-500 mt-8">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>StarWaska • Módulo 6: Facturación & Reportes Administrativos</span>
          <span>Desarrollado por: <strong>Efraín Emiliano Portilla Alanoca</strong></span>
        </div>
      </footer>
    </div>
  );
}
