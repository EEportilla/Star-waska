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
    <header className="bg-white border-b border-slate-200 px-3 sm:px-4 py-2.5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5 lg:gap-3 select-none shadow-sm">
      {/* Row 1: Brand + Cashier + Shift Status Button */}
      <div className="flex items-center justify-between gap-2.5 w-full lg:w-auto min-w-0">
        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
          <Link
            href="/admin"
            className="w-9 h-9 flex items-center justify-center rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-slate-900 transition-colors border border-slate-200 flex-shrink-0"
            title="Regresar al Dashboard Ejecutivo"
            aria-label="Regresar al Dashboard"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div className="w-8 h-8 rounded-lg bg-primary text-emerald-400 flex items-center justify-center shadow-sm flex-shrink-0">
            <Store className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <span className="font-extrabold text-slate-900 text-sm sm:text-base tracking-tight block truncate leading-tight">
              StarWaska POS
            </span>
            <div className="flex items-center gap-3 text-[11px] sm:text-xs text-slate-500 font-medium">
              <span className="flex items-center gap-1 min-w-0">
                <UserCheck className="w-3 h-3 text-slate-400 flex-shrink-0" />
                <span className="truncate max-w-[130px] sm:max-w-[200px]">{cashierName}</span>
              </span>
              <span className="hidden sm:flex items-center gap-1 text-slate-600 flex-shrink-0">
                <Clock className="w-3.5 h-3.5 text-zinc-500" />
                {currentTime || "Cargando hora..."}
              </span>
            </div>
          </div>
        </div>

        {/* Botón de Turno de Caja (siempre alineado a la derecha en móvil) */}
        {!isShiftLoading && onOpenShiftModal ? (
          <button
            type="button"
            onClick={() => onOpenShiftModal(hasOpenShift ? "close" : "open")}
            className={`px-3 py-2 min-h-[38px] rounded-xl text-xs font-bold border flex items-center gap-1.5 flex-shrink-0 shadow-sm transition-colors ${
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
                <Lock className="w-3.5 h-3.5" />
                <span>Cerrar Caja</span>
              </>
            ) : (
              <>
                <LockOpen className="w-3.5 h-3.5" />
                <span>Abrir Caja</span>
              </>
            )}
          </button>
        ) : (
          <span className="text-[11px] font-bold px-2.5 py-1.5 rounded-lg bg-slate-100 text-slate-500 border border-slate-200 flex-shrink-0">
            Verificando...
          </span>
        )}
      </div>

      {/* Row 2: Search + Camera + Manual Barcode */}
      <div className="flex items-center gap-2 w-full lg:flex-1 lg:max-w-xl">
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Buscar bebida o código..."
            className="w-full pl-9 pr-3 py-2 min-h-[40px] text-xs sm:text-sm rounded-xl bg-zinc-50 border border-zinc-300 focus:border-zinc-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-zinc-900/15 text-zinc-900 placeholder-zinc-400 transition-all"
          />
        </div>

        {onOpenCameraScanner && (
          <button
            type="button"
            onClick={onOpenCameraScanner}
            className="px-3 py-2 min-h-[40px] rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1.5 bg-primary hover:bg-primary-hover text-white border border-primary shadow-sm transition-all flex-shrink-0"
            title="Escanear código de barras con la cámara del celular"
            aria-label="Escanear con cámara"
          >
            <Camera className="w-4 h-4" />
            <span>Cámara</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => setShowBarcodeScanner(!showBarcodeScanner)}
          className={`px-3 py-2 min-h-[40px] rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1.5 border transition-all flex-shrink-0 ${
            showBarcodeScanner
              ? "bg-slate-900 text-white border-slate-900 shadow-sm"
              : "bg-slate-100 text-slate-700 border-slate-300 hover:bg-slate-200"
          }`}
          title="Ingresar código manualmente o usar pistola USB"
          aria-label="Ingresar código de barras"
        >
          <Barcode className="w-4 h-4" />
          <span className="hidden sm:inline">Lector Barra</span>
        </button>
      </div>

      {/* Barcode input modal popover */}
      {showBarcodeScanner && (
        <div className="w-full bg-zinc-50 p-3 rounded-xl border border-zinc-200 shadow-sm flex items-center justify-between gap-3">
          <form onSubmit={handleBarcodeSubmit} className="flex items-center gap-2 flex-1">
            <Barcode className="w-5 h-5 text-zinc-700" />
            <input
              type="text"
              autoFocus
              value={barcodeInput}
              onChange={(e) => setBarcodeInput(e.target.value)}
              placeholder="Ingresa o escanea código (ej: 7750243000101)..."
              className="flex-1 bg-white border border-zinc-300 rounded-lg px-3 py-1.5 text-xs sm:text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-zinc-900/20 font-mono"
            />
            <button
              type="submit"
              className="px-4 py-1.5 bg-primary hover:bg-primary-hover text-white font-bold rounded-lg text-xs sm:text-sm transition-colors shadow-sm"
            >
              Agregar
            </button>
          </form>
          <div className="hidden sm:flex text-xs text-zinc-600 font-medium items-center gap-1 flex-shrink-0">
            <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
            <span>Simulador de pistola láser</span>
          </div>
        </div>
      )}
    </header>
  );
}
