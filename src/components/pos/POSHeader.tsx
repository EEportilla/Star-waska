"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { 
  ArrowLeft, 
  Search, 
  Barcode, 
  Camera,
  Clock, 
  UserCheck, 
  Store,
  Sparkles,
  Lock,
  LockOpen,
} from "lucide-react";
import { formatDatePeru } from "@/lib/utils";

interface POSHeaderProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onBarcodeScan: (barcode: string) => void;
  onOpenCameraScanner?: () => void;
  hasOpenShift?: boolean;
  isShiftLoading?: boolean;
  onOpenShiftModal?: (mode: "open" | "close") => void;
  cashierName?: string;
}

export function POSHeader({
  searchQuery,
  onSearchChange,
  onBarcodeScan,
  onOpenCameraScanner,
  hasOpenShift = false,
  isShiftLoading = false,
  onOpenShiftModal,
  cashierName = "Efraín Portilla (Cajero 01)",
}: POSHeaderProps) {
  const [currentTime, setCurrentTime] = useState<string>("");
  const [barcodeInput, setBarcodeInput] = useState("");
  const [showBarcodeScanner, setShowBarcodeScanner] = useState(false);

  useEffect(() => {
    const update = () => setCurrentTime(formatDatePeru(new Date()));
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, []);

  const handleBarcodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (barcodeInput.trim()) {
      onBarcodeScan(barcodeInput.trim());
      setBarcodeInput("");
      setShowBarcodeScanner(false);
    }
  };

  return (
    <header className="bg-white border-b border-slate-200 px-3 sm:px-4 py-2 sm:py-2.5 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 select-none shadow-sm">
      {/* Brand & Cashier */}
      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
        <Link
          href="/admin"
          className="p-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-slate-900 transition-colors border border-slate-200 flex-shrink-0"
          title="Regresar al Dashboard Ejecutivo"
          aria-label="Regresar al Dashboard"
        >
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-amber-500 text-white flex items-center justify-center shadow-sm flex-shrink-0">
            <Store className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-slate-900 text-sm sm:text-base tracking-tight truncate">StarWaska POS</span>
              {!isShiftLoading && onOpenShiftModal ? (
                <button
                  type="button"
                  onClick={() => onOpenShiftModal(hasOpenShift ? "close" : "open")}
                  className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded border flex items-center gap-1 flex-shrink-0 transition-colors ${
                    hasOpenShift
                      ? "bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200"
                      : "bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-300"
                  }`}
                  title={
                    hasOpenShift
                      ? "Clic para realizar arqueo y cierre de caja"
                      : "Clic para abrir turno de caja"
                  }
                >
                  {hasOpenShift ? (
                    <>
                      <Lock className="w-2.5 h-2.5" />
                      <span>Cerrar Caja</span>
                    </>
                  ) : (
                    <>
                      <LockOpen className="w-2.5 h-2.5" />
                      <span>Abrir Caja</span>
                    </>
                  )}
                </button>
              ) : (
                <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 border border-slate-200 flex-shrink-0">
                  Verificando...
                </span>
              )}
            </div>
            <div className="flex items-center gap-3 text-xs text-slate-500 font-medium">
              <span className="flex items-center gap-1 min-w-0">
                <UserCheck className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                <span className="truncate max-w-[160px] sm:max-w-none">{cashierName}</span>
              </span>
              <span className="hidden sm:flex items-center gap-1 text-slate-600 flex-shrink-0">
                <Clock className="w-3.5 h-3.5 text-amber-600" />
                {currentTime || "Cargando hora..."}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Search & Barcode Simulator */}
      <div className="flex items-center gap-2 w-full sm:w-auto flex-1 max-w-xl">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Buscar bebida, licor o botana por nombre..."
            className="w-full pl-9 pr-4 py-2 text-xs sm:text-sm rounded-lg bg-slate-50 border border-slate-300 focus:border-amber-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/20 text-slate-900 placeholder-slate-400 transition-all"
          />
        </div>

        {onOpenCameraScanner && (
          <button
            type="button"
            onClick={onOpenCameraScanner}
            className="px-3 py-2 rounded-lg text-xs sm:text-sm font-bold flex items-center gap-1.5 bg-amber-600 hover:bg-amber-700 text-white border border-amber-600 shadow-sm transition-all"
            title="Escanear código de barras con la cámara del celular"
            aria-label="Escanear con cámara"
          >
            <Camera className="w-4 h-4" />
            <span className="hidden sm:inline">Cámara</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => setShowBarcodeScanner(!showBarcodeScanner)}
          className={`px-3 py-2 rounded-lg text-xs sm:text-sm font-bold flex items-center gap-1.5 border transition-all ${
            showBarcodeScanner
              ? "bg-amber-600 text-white border-amber-600 shadow-sm"
              : "bg-slate-100 text-slate-700 border-slate-300 hover:bg-slate-200"
          }`}
          title="Escanear Código de Barras"
        >
          <Barcode className="w-4 h-4" />
          <span className="hidden sm:inline">Lector Barra</span>
        </button>
      </div>

      {/* Barcode input modal popover */}
      {showBarcodeScanner && (
        <div className="w-full bg-amber-50/80 p-3 rounded-xl border border-amber-200 shadow-sm flex items-center justify-between gap-3 animate-in fade-in duration-200">
          <form onSubmit={handleBarcodeSubmit} className="flex items-center gap-2 flex-1">
            <Barcode className="w-5 h-5 text-amber-700" />
            <input
              type="text"
              autoFocus
              value={barcodeInput}
              onChange={(e) => setBarcodeInput(e.target.value)}
              placeholder="Ingresa o escanea código (ej: 7750243000101)..."
              className="flex-1 bg-white border border-amber-300 rounded-lg px-3 py-1.5 text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/30 font-mono"
            />
            <button
              type="submit"
              className="px-4 py-1.5 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-lg text-xs sm:text-sm transition-colors shadow-sm"
            >
              Agregar
            </button>
          </form>
          <div className="hidden sm:flex text-xs text-amber-800 font-medium items-center gap-1 flex-shrink-0">
            <Sparkles className="w-3.5 h-3.5 text-amber-600" />
            <span>Simulador de pistola láser</span>
          </div>
        </div>
      )}
    </header>
  );
}
