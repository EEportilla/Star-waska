"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Store,
  Boxes,
  Truck,
  BarChart3,
  ShoppingBag,
  ShieldCheck,
  ChevronLeft,
  ChevronRight,
  Flame,
  LogOut,
  UserCheck,
  AlertTriangle,
  Clock,
  Sparkles
} from "lucide-react";

interface AppSidebarProps {
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
  isMobileOpen?: boolean;
  onCloseMobile?: () => void;
  criticalStockCount?: number;
  activeDeliveriesCount?: number;
}

export function AppSidebar({
  isCollapsed = false,
  onToggleCollapse,
  isMobileOpen = false,
  onCloseMobile,
  criticalStockCount = 2,
  activeDeliveriesCount = 2,
}: AppSidebarProps) {
  const pathname = usePathname();

  const navigationGroups = [
    {
      group: "Operaciones",
      items: [
        {
          label: "Dashboard",
          href: "/admin",
          icon: LayoutDashboard,
          badge: null,
          color: "text-amber-500",
        },
        {
          label: "Punto de Venta POS",
          href: "/pos",
          icon: Store,
          badge: "Caja",
          badgeColor: "bg-emerald-100 text-emerald-800 border-emerald-200",
          color: "text-emerald-500",
        },
        {
          label: "Inventario & Kardex",
          href: "/inventario",
          icon: Boxes,
          badge: criticalStockCount > 0 ? `${criticalStockCount} alertas` : null,
          badgeColor: "bg-rose-100 text-rose-800 border-rose-200",
          color: "text-blue-500",
        },
        {
          label: "Logística & Envíos",
          href: "/delivery",
          icon: Truck,
          badge: activeDeliveriesCount > 0 ? `${activeDeliveriesCount} en ruta` : null,
          badgeColor: "bg-purple-100 text-purple-800 border-purple-200",
          color: "text-purple-500",
        },
        {
          label: "Facturación & Reportes",
          href: "/reportes",
          icon: BarChart3,
          badge: null,
          color: "text-indigo-500",
        },
      ],
    },
    {
      group: "Canales Comerciales",
      items: [
        {
          label: "Tienda B2B / Catálogo",
          href: "/tienda",
          icon: ShoppingBag,
          badge: "Público",
          badgeColor: "bg-slate-100 text-slate-700 border-slate-200",
          color: "text-amber-600",
        },
      ],
    },
  ];

  return (
    <>
      {/* Mobile Backdrop */}
      {isMobileOpen && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 z-40 bg-slate-900/60 backdrop-blur-xs lg:hidden transition-opacity"
        />
      )}

      {/* Main Sidebar Element */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 flex flex-col bg-slate-900 text-slate-200 border-r border-slate-800 transition-all duration-300 ease-in-out select-none shadow-2xl ${
          isCollapsed ? "w-20" : "w-64"
        } ${isMobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}`}
      >
        {/* Brand Header */}
        <div className="h-16 px-4 flex items-center justify-between border-b border-slate-800/80 bg-slate-950/40">
          <Link
            href="/admin"
            className="flex items-center gap-3 overflow-hidden group"
          >
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500 to-amber-700 text-slate-950 flex items-center justify-center font-black shadow-lg shadow-amber-600/20 flex-shrink-0 group-hover:scale-105 transition-transform">
              <Flame className="w-6 h-6 text-white" />
            </div>

            {!isCollapsed && (
              <div className="flex flex-col truncate">
                <span className="text-base font-black text-white tracking-tight leading-tight flex items-center gap-1.5">
                  StarWaska <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-400 font-bold border border-amber-500/30">B2B</span>
                </span>
                <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                  Suite Gerencial
                </span>
              </div>
            )}
          </Link>

          {/* Desktop Collapse Toggle */}
          {onToggleCollapse && (
            <button
              onClick={onToggleCollapse}
              className="hidden lg:flex w-7 h-7 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white items-center justify-center transition-colors border border-slate-700/60"
              title={isCollapsed ? "Expandir Menú (Alt+S)" : "Colapsar Menú"}
            >
              {isCollapsed ? (
                <ChevronRight className="w-4 h-4" />
              ) : (
                <ChevronLeft className="w-4 h-4" />
              )}
            </button>
          )}
        </div>

        {/* Navigation Groups List */}
        <div className="flex-1 overflow-y-auto py-4 px-3 space-y-6 scrollbar-thin scrollbar-thumb-slate-800">
          {navigationGroups.map((group, idx) => (
            <div key={idx} className="space-y-1">
              {!isCollapsed && (
                <div className="px-3 pb-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                  {group.group}
                </div>
              )}

              <div className="space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = pathname === item.href;

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => onCloseMobile && onCloseMobile()}
                      title={isCollapsed ? item.label : undefined}
                      className={`group relative flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                        isActive
                          ? "bg-amber-500 text-slate-950 font-black shadow-md shadow-amber-500/20"
                          : "text-slate-300 hover:text-white hover:bg-slate-800/80"
                      }`}
                    >
                      <Icon
                        className={`w-5 h-5 flex-shrink-0 transition-transform group-hover:scale-110 ${
                          isActive ? "text-slate-950" : item.color
                        }`}
                      />

                      {!isCollapsed && (
                        <div className="flex items-center justify-between flex-1 truncate">
                          <span className="truncate">{item.label}</span>
                          {item.badge && (
                            <span
                              className={`text-[10px] px-1.5 py-0.5 rounded-md font-bold border ml-2 ${
                                isActive
                                  ? "bg-slate-950/20 text-slate-950 border-slate-950/30"
                                  : item.badgeColor
                              }`}
                            >
                              {item.badge}
                            </span>
                          )}
                        </div>
                      )}

                      {/* Tooltip on Collapsed Mode */}
                      {isCollapsed && (
                        <div className="absolute left-full ml-3 px-2.5 py-1.5 bg-slate-950 text-white text-xs font-bold rounded-lg shadow-xl opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity whitespace-nowrap z-50 border border-slate-800">
                          {item.label}
                          {item.badge && ` (${item.badge})`}
                        </div>
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* User Card & Logout Footer */}
        <div className="p-3 border-t border-slate-800/80 bg-slate-950/60">
          {!isCollapsed ? (
            <div className="flex items-center justify-between p-2 rounded-xl bg-slate-900 border border-slate-800">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400 font-bold flex-shrink-0 text-xs">
                  EP
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-white truncate leading-tight">
                    Efraín Portilla
                  </p>
                  <p className="text-[10px] text-amber-400/90 font-medium truncate flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                    Administrador
                  </p>
                </div>
              </div>

              <Link
                href="/login"
                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800 transition-colors"
                title="Cerrar Sesión / Cambiar Perfil"
              >
                <LogOut className="w-4 h-4" />
              </Link>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <div
                className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400 font-black text-xs"
                title="Efraín Portilla (Admin)"
              >
                EP
              </div>
              <Link
                href="/login"
                className="p-2 rounded-xl text-slate-400 hover:text-rose-400 hover:bg-slate-800 transition-colors"
                title="Cerrar Sesión"
              >
                <LogOut className="w-4 h-4" />
              </Link>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
