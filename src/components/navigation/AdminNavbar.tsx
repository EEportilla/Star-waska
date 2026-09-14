"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { 
  Store, 
  Boxes, 
  ShoppingBag, 
  Truck, 
  BarChart3, 
  ShieldCheck, 
  Flame,
  LayoutDashboard,
  LogOut,
  UserCheck
} from "lucide-react";

export function AdminNavbar() {
  const pathname = usePathname();

  const navItems = [
    { label: "Dashboard", href: "/admin", icon: LayoutDashboard },
    { label: "POS Mostrador", href: "/pos", icon: Store },
    { label: "Inventario & Kardex", href: "/inventario", icon: Boxes },
    { label: "Logística", href: "/delivery", icon: Truck },
    { label: "Facturación & Reportes", href: "/reportes", icon: BarChart3 },
    { label: "Tienda B2B", href: "/tienda", icon: ShoppingBag },
  ];

  return (
    <nav className="bg-white border-b border-slate-200 sticky top-0 z-40 select-none shadow-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-12 flex items-center justify-between gap-4">
        {/* Brand indicator */}
        <Link href="/admin" className="flex items-center gap-2 flex-shrink-0">
          <div className="w-7 h-7 rounded-lg bg-amber-600 text-white flex items-center justify-center font-black shadow-xs">
            <Flame className="w-4 h-4" />
          </div>
          <div className="hidden sm:block">
            <span className="text-xs font-black text-slate-900 tracking-tight block leading-none">
              StarWaska B2B
            </span>
            <span className="text-[9px] font-bold uppercase text-slate-500 tracking-wider">
              Suite de Administración
            </span>
          </div>
        </Link>

        {/* Links Segmented Pills */}
        <div className="flex items-center gap-1 overflow-x-auto scrollbar-none py-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all ${
                  isActive
                    ? "bg-amber-600 text-white shadow-xs font-black"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>

        {/* User indicator & Exit link */}
        <div className="flex items-center gap-2 flex-shrink-0">
          <div className="hidden lg:flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 text-[11px] font-bold text-slate-700">
            <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
            <span>Admin Activo</span>
          </div>

          <Link
            href="/login"
            className="flex items-center gap-1 text-[11px] font-bold text-slate-500 hover:text-slate-900 p-1.5 rounded-lg hover:bg-slate-100 transition-colors"
            title="Cambiar Perfil / Salir"
          >
            <LogOut className="w-3.5 h-3.5 text-slate-400" />
            <span className="hidden sm:inline">Salir</span>
          </Link>
        </div>
      </div>
    </nav>
  );
}
