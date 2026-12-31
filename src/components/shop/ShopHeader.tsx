"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import type { User as SupabaseUser } from "@supabase/supabase-js";
import {
  Search,
  ShoppingCart,
  Flame,
  TableProperties,
  User,
  ShieldCheck,
  Store,
  Truck,
  LogOut,
  Package,
} from "lucide-react";
import { getCurrentUserProfile, signOutUser, ROLE_LABELS } from "@/lib/services/auth-service";
import { createClient } from "@/lib/supabase/client";
import { Profile, UserRole } from "@/types";

interface ShopHeaderProps {
  searchQuery: string;
  cartCount: number;
  onSearchChange: (q: string) => void;
  onOpenCart: () => void;
  onOpenMatrix?: () => void;
  onOpenAuth?: () => void;
  storeName?: string;
  storeTagline?: string;
}

export function ShopHeader({
  searchQuery,
  cartCount,
  onSearchChange,
  onOpenCart,
  onOpenMatrix,
  onOpenAuth,
  storeName = "StarWaska",
  storeTagline = "Distribuidora de Bebidas & Insumos",
}: ShopHeaderProps) {
  const [currentUser, setCurrentUser] = useState<{
    user: SupabaseUser;
    profile: Profile | null;
    role: UserRole | null;
  } | null>(null);
  const [isMobileAccountOpen, setIsMobileAccountOpen] = useState(false);

  useEffect(() => {
    let isMounted = true;
    async function checkUser() {
      const data = await getCurrentUserProfile();
      if (!isMounted) return;
      if (data.user) {
        setCurrentUser({
          user: data.user,
          profile: data.profile,
          role: data.role,
        });
      } else {
        setCurrentUser(null);
      }
    }
    checkUser();

    // Suscribirse a cambios en la sesión de Supabase
    try {
      const supabase = createClient();
      const { data: { subscription } } = supabase.auth.onAuthStateChange(() => {
        checkUser();
      });

      return () => {
        isMounted = false;
        subscription.unsubscribe();
      };
    } catch {
      return () => {
        isMounted = false;
      };
    }
  }, []);

  const handleLogout = async () => {
    try {
      await signOutUser();
    } catch (err) {
      console.error("[ShopHeader] Error al cerrar sesión:", err);
    } finally {
      setCurrentUser(null);
      window.location.reload();
    }
  };

  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-40 shadow-sm">
      {/* Main Bar */}
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2 sm:gap-4">
        {/* Brand */}
        <div className="flex items-center gap-2 min-w-0">
          <Link href="/tienda" className="flex items-center gap-2 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-amber-600 text-white flex items-center justify-center shadow-sm flex-shrink-0">
              <Flame className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-black text-slate-900 text-sm sm:text-base tracking-tight truncate">{storeName}</span>
                <span className="hidden sm:inline-flex text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300 flex-shrink-0">
                  B2B Mayorista & Tienda
                </span>
              </div>
              <span className="hidden sm:block text-[11px] text-slate-500 -mt-0.5 font-medium truncate">
                {storeTagline}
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
              className="w-full pl-9 pr-4 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
            />
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2">
          <Link
            href="/rastreo"
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-lg text-xs font-bold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 transition-colors"
            title="Rastrear estado de tu pedido en vivo"
            aria-label="Rastrear Pedido"
          >
            <Truck className="w-4 h-4 text-purple-600" />
            <span className="hidden sm:inline">Rastrear Pedido</span>
          </Link>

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

          {/* Estado de Autenticación Dinámico */}
          {currentUser ? (
            <div className="flex items-center gap-1.5 sm:gap-2 relative">
              {/* Desktop quick links */}
              <Link
                href="/mis-pedidos"
                className="hidden md:flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 font-bold text-xs sm:text-sm transition-colors"
                title="Ver mis pedidos, seguimiento en vivo y comprobantes"
              >
                <Package className="w-4 h-4 text-amber-700" />
                <span>Mis Pedidos</span>
              </Link>

              {currentUser.role === "admin" && (
                <Link
                  href="/admin"
                  className="hidden md:flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs sm:text-sm shadow-sm transition-all"
                >
                  <ShieldCheck className="w-4 h-4 text-amber-400" />
                  <span>Panel Admin</span>
                </Link>
              )}

              {currentUser.role === "cashier" && (
                <Link
                  href="/pos"
                  className="hidden md:flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm shadow-sm transition-all"
                >
                  <Store className="w-4 h-4 text-white" />
                  <span>Punto POS</span>
                </Link>
              )}

              {currentUser.role === "driver" && (
                <Link
                  href="/delivery"
                  className="hidden md:flex items-center gap-1.5 px-3 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs sm:text-sm shadow-sm transition-all"
                >
                  <Truck className="w-4 h-4 text-white" />
                  <span>Despachos</span>
                </Link>
              )}

              {/* Desktop Perfil & Salir */}
              <div className="hidden md:flex items-center gap-1.5 bg-slate-100 border border-slate-200 pl-2.5 pr-1 py-1 rounded-xl text-xs font-bold text-slate-700">
                <span className="truncate max-w-[110px]">
                  {currentUser.profile?.full_name?.split(" ")[0] || currentUser.user.email?.split("@")[0]}
                </span>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-white text-slate-600 border border-slate-200 uppercase font-mono hidden lg:inline">
                  {currentUser.role ? ROLE_LABELS[currentUser.role] : "Usuario"}
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  aria-label="Cerrar sesión"
                  title="Cerrar sesión"
                  className="p-1.5 rounded-lg hover:bg-white hover:text-rose-600 text-slate-400 transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Mobile compact account menu */}
              <button
                type="button"
                onClick={() => setIsMobileAccountOpen((prev) => !prev)}
                aria-label="Menú de cuenta"
                aria-expanded={isMobileAccountOpen}
                className="md:hidden flex items-center gap-1.5 px-2.5 py-2 min-h-[38px] rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-800 text-xs font-bold"
              >
                <User className="w-4 h-4 text-amber-700" />
                <span className="max-w-[70px] truncate">
                  {currentUser.profile?.full_name?.split(" ")[0] || "Cuenta"}
                </span>
              </button>

              {isMobileAccountOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40 md:hidden"
                    onClick={() => setIsMobileAccountOpen(false)}
                  />
                  <div className="absolute right-0 top-12 z-50 w-56 bg-white border border-slate-200 rounded-2xl shadow-xl p-2 space-y-1 md:hidden">
                    <div className="px-3 py-2 border-b border-slate-100">
                      <p className="text-xs font-black text-slate-900 truncate">
                        {currentUser.profile?.full_name || currentUser.user.email}
                      </p>
                      <p className="text-[10px] font-semibold text-slate-500">
                        {currentUser.role ? ROLE_LABELS[currentUser.role] : "Usuario"}
                      </p>
                    </div>
                    <Link
                      href="/mis-pedidos"
                      onClick={() => setIsMobileAccountOpen(false)}
                      className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-bold text-amber-900 bg-amber-50 hover:bg-amber-100"
                    >
                      <Package className="w-4 h-4 text-amber-700" />
                      <span>Mis Pedidos</span>
                    </Link>
                    {currentUser.role === "admin" && (
                      <Link
                        href="/admin"
                        onClick={() => setIsMobileAccountOpen(false)}
                        className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-bold text-slate-800 hover:bg-slate-100"
                      >
                        <ShieldCheck className="w-4 h-4 text-amber-600" />
                        <span>Panel Admin</span>
                      </Link>
                    )}
                    {currentUser.role === "cashier" && (
                      <Link
                        href="/pos"
                        onClick={() => setIsMobileAccountOpen(false)}
                        className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-bold text-emerald-800 hover:bg-emerald-50"
                      >
                        <Store className="w-4 h-4 text-emerald-600" />
                        <span>Punto POS</span>
                      </Link>
                    )}
                    {currentUser.role === "driver" && (
                      <Link
                        href="/delivery"
                        onClick={() => setIsMobileAccountOpen(false)}
                        className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-bold text-purple-800 hover:bg-purple-50"
                      >
                        <Truck className="w-4 h-4 text-purple-600" />
                        <span>Despachos</span>
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setIsMobileAccountOpen(false);
                        handleLogout();
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-bold text-rose-700 hover:bg-rose-50"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Cerrar Sesión</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              aria-label="Iniciar Sesión"
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-2 min-h-[38px] rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs sm:text-sm shadow-sm transition-all active:scale-95"
            >
              <User className="w-4 h-4" />
              <span className="hidden sm:inline">Iniciar Sesión</span>
            </button>
          )}

          {/* Botón Carrito */}
          <button
            type="button"
            onClick={onOpenCart}
            aria-label="Abrir carrito"
            className="relative px-3 sm:px-4 py-2 min-h-[38px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs sm:text-sm flex items-center gap-1.5 sm:gap-2 transition-all shadow-sm active:scale-[0.98]"
          >
            <ShoppingCart className="w-4 h-4 text-amber-400" />
            <span className="hidden sm:inline">Carrito</span>
            {cartCount > 0 && (
              <span className="px-1.5 sm:px-2 py-0.5 rounded-full bg-amber-500 text-slate-950 font-black text-xs">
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
            className="w-full pl-9 pr-4 py-2 text-xs bg-white border border-slate-300 rounded-lg text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
          />
        </div>
      </div>
    </header>
  );
}
