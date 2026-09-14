"use client";

import Link from "next/link";
import { 
  ArrowLeft, 
  Search, 
  ShoppingCart, 
  Flame, 
  Truck, 
  Sparkles,
  MapPin,
  TableProperties,
  Download,
  User
} from "lucide-react";

interface ShopHeaderProps {
  searchQuery: string;
  cartCount: number;
  onSearchChange: (q: string) => void;
  onOpenCart: () => void;
  onOpenMatrix?: () => void;
  onOpenAuth?: () => void;
}

export function ShopHeader({
  searchQuery,
  cartCount,
  onSearchChange,
  onOpenCart,
  onOpenMatrix,
  onOpenAuth,
}: ShopHeaderProps) {
  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-40 shadow-xs select-none">
      

      {/* Main Bar */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Brand */}
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="p-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-slate-900 transition-colors border border-slate-200"
            title="Regresar al Portal Principal"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>

          <Link href="/tienda" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-amber-600 text-white flex items-center justify-center shadow-xs">
              <Flame className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-black text-slate-900 text-base tracking-tight">StarWaska</span>
                <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300">
                  B2B Mayorista & Tienda
                </span>
              </div>
              <span className="text-[11px] text-slate-500 block -mt-0.5 font-medium">
                Distribuidora de Bebidas & Insumos
              </span>
            </div>
          </Link>
        </div>

        {/* Search */}
        <div className="flex-1 max-w-md hidden md:block">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Buscar por marca, SKU o descripción..."
              className="w-full pl-9 pr-4 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-300 rounded-lg text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
            />
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2">
          {onOpenMatrix && (
            <button
              type="button"
              onClick={onOpenMatrix}
              className="hidden lg:flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-300 transition-colors"
            >
              <TableProperties className="w-4 h-4 text-amber-700" />
              <span>Matriz B2B</span>
            </button>
          )}

          <Link
            href="/delivery"
            className="hidden sm:flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 border border-slate-200 transition-colors"
          >
            <MapPin className="w-3.5 h-3.5 text-purple-600" />
            <span>Rastrear Pedido</span>
          </Link>

          <button
            type="button"
            onClick={onOpenAuth}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs sm:text-sm shadow-xs transition-all active:scale-95"
          >
            <User className="w-4 h-4" />
            <span>Iniciar Sesión</span>
          </button>

          <button
            type="button"
            onClick={onOpenCart}
            className="relative px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs sm:text-sm flex items-center gap-2 transition-all shadow-sm active:scale-[0.98]"
          >
            <ShoppingCart className="w-4 h-4 text-amber-400" />
            <span>Carrito</span>
            {cartCount > 0 && (
              <span className="ml-1 px-2 py-0.5 rounded-full bg-amber-500 text-slate-950 font-black text-xs">
                {cartCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Mobile Search Bar */}
      <div className="px-4 pb-3 md:hidden">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Buscar por marca o SKU..."
            className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
          />
        </div>
      </div>
    </header>
  );
}
