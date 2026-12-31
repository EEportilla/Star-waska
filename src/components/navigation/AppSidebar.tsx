"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Store,
  Boxes,
  Truck,
  BarChart3,
  Users,
  Settings,
  ShoppingBag,
  ChevronLeft,
  ChevronRight,
  Flame,
  LogOut,
  X,
} from "lucide-react";
import { UserRole } from "@/types";
import { getCurrentUserProfile, signOutUser, ROLE_LABELS, ROLE_REDIRECTS } from "@/lib/services/auth-service";

interface AppSidebarProps {
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
  isMobileOpen?: boolean;
  onCloseMobile?: () => void;
  criticalStockCount?: number;
  activeDeliveriesCount?: number;
  onRoleResolved?: (role: UserRole | null) => void;
}

interface SidebarNavItem {
  label: string;
  href: string;
  icon: React.ElementType;
  badge: string | null;
  badgeColor?: string;
  color: string;
  allowedRoles: readonly UserRole[];
}

export function AppSidebar({
  isCollapsed = false,
  onToggleCollapse,
  isMobileOpen = false,
  onCloseMobile,
  criticalStockCount = 0,
  activeDeliveriesCount = 0,
  onRoleResolved,
}: AppSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();

  const [currentUser, setCurrentUser] = useState<{
    name: string;
    roleLabel: string;
    initials: string;
    role: UserRole | null;
  }>({
    name: "Cargando...",
    roleLabel: "Verificando acceso",
    initials: "SW",
    role: null,
  });

  const onRoleResolvedRef = useRef(onRoleResolved);
  useEffect(() => {
    onRoleResolvedRef.current = onRoleResolved;
  }, [onRoleResolved]);

  useEffect(() => {
    let isMounted = true;
    async function loadUser() {
      const { user, profile, role } = await getCurrentUserProfile();
      if (!isMounted) return;

      if (user && role) {
        const name = profile?.full_name || user.email?.split("@")[0] || "Usuario";
        const roleLabel = ROLE_LABELS[role] || "Usuario";
        const words = name.trim().split(/\s+/);
        const initials =
          words.length > 1
            ? (words[0][0] + words[1][0]).toUpperCase()
            : name.slice(0, 2).toUpperCase();
        setCurrentUser({ name, roleLabel, initials, role });
        onRoleResolvedRef.current?.(role);
      } else {
        setCurrentUser({
          name: "Sin sesión",
          roleLabel: "No autenticado",
          initials: "--",
          role: null,
        });
        onRoleResolvedRef.current?.(null);
      }
    }
    loadUser();
    return () => {
      isMounted = false;
    };
  }, []);

  const handleLogout = async () => {
    try {
      await signOutUser();
    } catch (err) {
      console.error("[AppSidebar] Error al cerrar sesión:", err);
    } finally {
      router.push("/tienda");
    }
  };

  const navigationGroups: { group: string; items: SidebarNavItem[] }[] = [
    {
      group: "Operaciones",
      items: [
        {
          label: "Dashboard",
          href: "/admin",
          icon: LayoutDashboard,
          badge: null,
          color: "text-amber-500",
          allowedRoles: ["admin"],
        },
        {
          label: "Punto de Venta POS",
          href: "/pos",
          icon: Store,
          badge: "Caja",
          badgeColor: "bg-emerald-100 text-emerald-800 border-emerald-200",
          color: "text-emerald-500",
          allowedRoles: ["admin", "cashier"],
        },
        {
          label: "Inventario & Kardex",
          href: "/inventario",
          icon: Boxes,
          badge: criticalStockCount > 0 ? `${criticalStockCount} alertas` : null,
          badgeColor: "bg-rose-100 text-rose-800 border-rose-200",
          color: "text-blue-500",
          allowedRoles: ["admin"],
        },
        {
          label: "Logística & Envíos",
          href: "/delivery",
          icon: Truck,
          badge: activeDeliveriesCount > 0 ? `${activeDeliveriesCount} en ruta` : null,
          badgeColor: "bg-purple-100 text-purple-800 border-purple-200",
          color: "text-purple-500",
          allowedRoles: ["admin", "driver"],
        },
        {
          label: "Facturación & Reportes",
          href: "/reportes",
          icon: BarChart3,
          badge: null,
          color: "text-indigo-500",
          allowedRoles: ["admin"],
        },
        {
          label: "Usuarios & Roles",
          href: "/usuarios",
          icon: Users,
          badge: null,
          color: "text-slate-600",
          allowedRoles: ["admin"],
        },
        {
          label: "Configuración",
          href: "/configuracion",
          icon: Settings,
          badge: null,
          color: "text-amber-600",
          allowedRoles: ["admin"],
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
          allowedRoles: ["admin", "cashier", "driver", "customer"],
        },
      ],
    },
  ];

  const visibleNavigationGroups = navigationGroups
    .map((group) => ({
      ...group,
      items: currentUser.role
        ? group.items.filter((item) => item.allowedRoles.includes(currentUser.role!))
        : group.items.filter((item) => item.href === "/tienda"),
    }))
    .filter((group) => group.items.length > 0);

  const homeHref = currentUser.role ? ROLE_REDIRECTS[currentUser.role] : "/";

  return (
    <>
      {/* Mobile Backdrop */}
      {isMobileOpen && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 z-40 bg-slate-900/60 backdrop-blur-sm lg:hidden transition-opacity"
        />
      )}

      {/* Main Sidebar Element - B2B Light UI */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 flex flex-col bg-white text-slate-800 border-r border-slate-200 transition-all duration-300 ease-in-out select-none shadow-sm w-72 max-w-[85vw] ${
          isCollapsed ? "lg:w-20" : "lg:w-64"
        } ${isMobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}`}
      >
        {/* Brand Header */}
        <div className="h-16 px-4 flex items-center justify-between border-b border-slate-200 bg-slate-50">
          <Link
            href={homeHref}
            onClick={() => onCloseMobile && onCloseMobile()}
            className="flex items-center gap-3 overflow-hidden group"
          >
            <div className="w-10 h-10 rounded-xl bg-amber-600 text-white flex items-center justify-center font-black shadow-sm flex-shrink-0 group-hover:bg-amber-700 transition-colors">
              <Flame className="w-5 h-5 text-white" />
            </div>

            <div className={`flex flex-col truncate ${isCollapsed ? "lg:hidden" : ""}`}>
              <span className="text-base font-black text-slate-900 tracking-tight leading-tight flex items-center gap-1.5">
                StarWaska <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 font-bold border border-amber-200">B2B</span>
              </span>
              <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider">
                Suite Gerencial
              </span>
            </div>
          </Link>

          {/* Mobile Close Button */}
          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Cerrar menú de navegación"
              className="lg:hidden w-10 h-10 rounded-xl bg-white hover:bg-slate-100 text-slate-600 hover:text-slate-900 flex items-center justify-center transition-colors border border-slate-200 shadow-sm flex-shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          )}

          {/* Desktop Collapse Toggle */}
          {onToggleCollapse && (
            <button
              type="button"
              onClick={onToggleCollapse}
              className="hidden lg:flex w-7 h-7 rounded-lg bg-white hover:bg-slate-100 text-slate-500 hover:text-slate-900 items-center justify-center transition-colors border border-slate-200 shadow-sm"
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
        <div className="flex-1 overflow-y-auto py-4 px-3 space-y-6">
          {visibleNavigationGroups.map((group) => (
            <div key={group.group} className="space-y-1">
              <div
                className={`px-3 pb-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-500 ${
                  isCollapsed ? "lg:hidden" : ""
                }`}
              >
                {group.group}
              </div>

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
                      className={`group relative flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all border ${
                        isActive
                          ? "bg-amber-50 text-amber-950 font-extrabold border-amber-200 shadow-sm"
                          : "border-transparent text-slate-700 hover:text-slate-900 hover:bg-slate-100"
                      }`}
                    >
                      <Icon
                        className={`w-5 h-5 flex-shrink-0 transition-transform group-hover:scale-105 ${
                          isActive ? "text-amber-600" : item.color
                        }`}
                      />

                      <div
                        className={`flex items-center justify-between flex-1 truncate ${
                          isCollapsed ? "lg:hidden" : ""
                        }`}
                      >
                        <span className="truncate">{item.label}</span>
                        {item.badge && (
                          <span
                            className={`text-[10px] px-1.5 py-0.5 rounded-md font-bold border ml-2 ${
                              isActive
                                ? "bg-white text-amber-900 border-amber-300"
                                : item.badgeColor
                            }`}
                          >
                            {item.badge}
                          </span>
                        )}
                      </div>

                      {/* Tooltip on Collapsed Desktop Mode */}
                      {isCollapsed && (
                        <div className="hidden lg:block absolute left-full ml-3 px-2.5 py-1.5 bg-slate-900 text-white text-xs font-bold rounded-lg shadow-xl opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity whitespace-nowrap z-50">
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
        <div className="p-3 border-t border-slate-200 bg-slate-50">
          <div className={`${isCollapsed ? "lg:hidden" : ""}`}>
            <div className="flex items-center justify-between p-2 rounded-xl bg-white border border-slate-200 shadow-sm">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-amber-100 border border-amber-200 flex items-center justify-center text-amber-800 font-bold flex-shrink-0 text-xs uppercase">
                  {currentUser.initials}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 truncate leading-tight">
                    {currentUser.name}
                  </p>
                  <p className="text-[10px] text-slate-600 font-medium truncate flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                    {currentUser.roleLabel}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleLogout}
                aria-label="Cerrar Sesión"
                className="w-9 h-9 flex items-center justify-center rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors flex-shrink-0"
                title="Cerrar Sesión / Salir"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>

          {isCollapsed && (
            <div className="hidden lg:flex flex-col items-center gap-2">
              <div
                className="w-10 h-10 rounded-xl bg-amber-100 border border-amber-200 flex items-center justify-center text-amber-800 font-black text-xs uppercase"
                title={`${currentUser.name} (${currentUser.roleLabel})`}
              >
                {currentUser.initials}
              </div>
              <button
                type="button"
                onClick={handleLogout}
                aria-label="Cerrar Sesión"
                className="p-2 rounded-xl text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                title="Cerrar Sesión"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
