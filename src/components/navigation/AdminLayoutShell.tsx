"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { 
  Menu, 
  Clock, 
  Database, 
  Store, 
  Boxes, 
  Truck, 
  BarChart3, 
  ShoppingBag, 
  ExternalLink,
  ChevronRight,
  ShieldCheck,
  CheckCircle2,
  Bell
} from "lucide-react";
import { AppSidebar } from "./AppSidebar";

interface AdminLayoutShellProps {
  children: React.ReactNode;
  activeTitle?: string;
  activeSubtitle?: string;
  criticalStockCount?: number;
  activeDeliveriesCount?: number;
  hideSidebarOnMount?: boolean; // Útil para modo táctil POS
}

export function AdminLayoutShell({
  children,
  activeTitle,
  activeSubtitle,
  criticalStockCount = 2,
  activeDeliveriesCount = 2,
  hideSidebarOnMount = false,
}: AdminLayoutShellProps) {
  const pathname = usePathname();
  const [isCollapsed, setIsCollapsed] = useState(hideSidebarOnMount);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [currentTime, setCurrentTime] = useState("");

  // Reloj sincronizado con America/Lima (UTC-5)
  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      const formatter = new Intl.DateTimeFormat("es-PE", {
        timeZone: "America/Lima",
        weekday: "short",
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
      });
      setCurrentTime(formatter.format(now));
    };

    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  // Mapeo automático de títulos según la ruta
  const routeMeta: Record<string, { title: string; subtitle: string; section: string }> = {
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
  };

  const currentMeta = routeMeta[pathname] || {
    title: activeTitle || "Panel Administrativo",
    subtitle: activeSubtitle || "Sistema StarWaska B2B",
    section: "StarWaska",
  };

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col antialiased">
      {/* Persitent Sidebar */}
      <AppSidebar
        isCollapsed={isCollapsed}
        onToggleCollapse={() => setIsCollapsed(!isCollapsed)}
        isMobileOpen={isMobileOpen}
        onCloseMobile={() => setIsMobileOpen(false)}
        criticalStockCount={criticalStockCount}
        activeDeliveriesCount={activeDeliveriesCount}
      />

      {/* Main Content Wrap */}
      <div
        className={`flex-1 flex flex-col transition-all duration-300 ${
          isCollapsed ? "lg:pl-20" : "lg:pl-64"
        }`}
      >
        {/* Top Header / App Bar Limpio y Minimalista */}
        <header className="sticky top-0 z-30 h-14 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 shadow-xs">
          {/* Left: Mobile hamburger & Clean Title */}
          <div className="flex items-center gap-3">
            <button
              onClick={() => setIsMobileOpen(true)}
              className="lg:hidden p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
              aria-label="Abrir Menú"
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Breadcrumb interactivo con acceso a Dashboard */}
            <div className="flex items-center gap-2 text-xs">
              <Link
                href="/admin"
                className="text-slate-500 hover:text-amber-600 font-semibold transition-colors flex items-center gap-1"
                title="Ir al Dashboard Gerencial"
              >
                <span>StarWaska</span>
              </Link>
              <span className="text-slate-400">/</span>
              <h2 className="text-sm sm:text-base font-black text-slate-900 tracking-tight">
                {currentMeta.title}
              </h2>
            </div>
          </div>
        </header>

        {/* Dynamic Page Content */}
        <main className="flex-1 flex flex-col p-4 sm:p-6 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
