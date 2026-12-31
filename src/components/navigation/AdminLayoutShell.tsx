"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import { UserRole } from "@/types";
import { ROLE_REDIRECTS } from "@/lib/services/auth-service";
import { AppSidebar } from "./AppSidebar";

interface AdminLayoutShellProps {
  children: React.ReactNode;
  activeTitle?: string;
  activeSubtitle?: string;
  criticalStockCount?: number;
  activeDeliveriesCount?: number;
  hideSidebarOnMount?: boolean;
}

const ROUTE_META: Record<string, { title: string; subtitle: string; section: string }> = {
  "/admin": {
    title: "Dashboard Ejecutivo & Centro de Control",
    subtitle: "Consolidación en vivo de transacciones, stock e indicadores clave",
    section: "Gerencia",
  },
  "/pos": {
    title: "Punto de Venta (POS Mostrador)",
    subtitle: "Ventas rápidas, cálculo de vueltos y emisión de tickets térmicos",
    section: "Caja Mostrador",
  },
  "/inventario": {
    title: "Inventario Centralizado & Kardex Valorizado",
    subtitle: "Gestión de existencias físicas, alertas mínimas y movimientos atómicos",
    section: "Almacén",
  },
  "/delivery": {
    title: "Logística de Despachos & Monitoreo GPS",
    subtitle: "Control de envíos en 4 estados y asignación de motorizados en ruta",
    section: "Distribución",
  },
  "/reportes": {
    title: "Facturación, Corte de Caja & Auditoría",
    subtitle: "Arqueo por turno, rotación comercial y reposición de compras",
    section: "Administración",
  },
  "/usuarios": {
    title: "Gestión de Usuarios & Roles RBAC",
    subtitle: "Control de personal operativo, roles y accesos activos del sistema",
    section: "Administración",
  },
  "/configuracion": {
    title: "Configuración del Negocio & Tarifas Delivery",
    subtitle: "Identidad corporativa, ubicación GPS del local y cobertura por zonas",
    section: "Administración",
  },
};

export function AdminLayoutShell({
  children,
  activeTitle,
  activeSubtitle,
  criticalStockCount = 0,
  activeDeliveriesCount = 0,
  hideSidebarOnMount = false,
}: AdminLayoutShellProps) {
  const pathname = usePathname();
  const [isCollapsed, setIsCollapsed] = useState(hideSidebarOnMount);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [userRole, setUserRole] = useState<UserRole | null>(null);

  const homeHref = userRole ? ROLE_REDIRECTS[userRole] || "/tienda" : "/tienda";
  const homeTitle =
    userRole === "admin" ? "Ir al Dashboard Gerencial" : "Ir al inicio de mi panel";

  const currentMeta = ROUTE_META[pathname] || {
    title: activeTitle || "Panel Administrativo",
    subtitle: activeSubtitle || "Sistema StarWaska B2B",
    section: "StarWaska",
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col antialiased">
      {/* Persistent Sidebar */}
      <AppSidebar
        isCollapsed={isCollapsed}
        onToggleCollapse={() => setIsCollapsed((prev) => !prev)}
        isMobileOpen={isMobileOpen}
        onCloseMobile={() => setIsMobileOpen(false)}
        criticalStockCount={criticalStockCount}
        activeDeliveriesCount={activeDeliveriesCount}
        onRoleResolved={setUserRole}
      />

      {/* Main Content Wrap */}
      <div
        className={`flex-1 flex flex-col transition-all duration-300 ${
          isCollapsed ? "lg:pl-20" : "lg:pl-64"
        }`}
      >
        {/* Top Header / App Bar Limpio y Minimalista */}
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 shadow-sm">
          {/* Left: Mobile hamburger & Clean Title */}
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setIsMobileOpen(true)}
              className="lg:hidden w-10 h-10 flex items-center justify-center rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors flex-shrink-0"
              aria-label="Abrir Menú"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 text-sm min-w-0 flex-1">
              <Link
                href={homeHref}
                className="hidden sm:inline-flex text-slate-500 hover:text-amber-600 font-semibold transition-colors items-center gap-1 flex-shrink-0"
                title={homeTitle}
              >
                <span>StarWaska</span>
              </Link>
              <span className="hidden sm:inline text-slate-400 flex-shrink-0">/</span>
              <h2 className="text-base sm:text-lg font-black text-slate-900 tracking-tight truncate">
                {currentMeta.title}
              </h2>
            </div>
          </div>
        </header>

        {/* Dynamic Page Content (Aprovechamiento amplio de pantalla B2B) */}
        <main className="flex-1 flex flex-col px-4 sm:px-6 lg:px-8 py-5 sm:py-6 max-w-[1800px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
