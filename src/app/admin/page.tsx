"use client";

import { useState } from "react";
import Link from "next/link";
import { 
  Store, 
  Boxes, 
  ShoppingBag, 
  Truck, 
  BarChart3, 
  ShieldCheck, 
  Flame, 
  ArrowRight,
  LogOut,
  UserCheck,
  CheckCircle2,
  Building2,
  Clock,
  Sparkles
} from "lucide-react";

export default function AdminDashboardPage() {
  const [adminUser] = useState({
    name: "Efraín Emiliano Portilla Alanoca",
    role: "Administrador Gerencial",
    email: "admin@starwaska.pe",
  });

  const modules = [
    {
      id: "pos",
      title: "Punto de Venta (POS Mostrador)",
      moduleCode: "Módulo 2",
      desc: "Gestión de ventas en caja física, lectura de barras, cobros en efectivo/Yape/tarjeta y comprobantes.",
      icon: Store,
      href: "/pos",
      color: "bg-amber-500 text-white",
      badgeBg: "bg-amber-50 text-amber-900 border-amber-200",
      cta: "Abrir POS Mostrador",
    },
    {
      id: "inventario",
      title: "Inventario & Kardex Valorizado",
      moduleCode: "Módulo 3",
      desc: "Control atómico de existencias, Kardex en tiempo real, alertas de stock mínimo y reposición.",
      icon: Boxes,
      href: "/inventario",
      color: "bg-blue-600 text-white",
      badgeBg: "bg-blue-50 text-blue-900 border-blue-200",
      cta: "Gestionar Stock & Kardex",
    },
    {
      id: "delivery",
      title: "Logística & Despachos en Vivo",
      moduleCode: "Módulo 5",
      desc: "Monitoreo de pedidos en 4 estados, asignación de motorizados y mapa de seguimiento GPS.",
      icon: Truck,
      href: "/delivery",
      color: "bg-purple-600 text-white",
      badgeBg: "bg-purple-50 text-purple-900 border-purple-200",
      cta: "Ver Panel de Despachos",
    },
    {
      id: "reportes",
      title: "Facturación & Reportes Gerenciales",
      moduleCode: "Módulo 6",
      desc: "Cierres de caja por turno, ranking de rotación de marcas y planificación de compras a proveedores.",
      icon: BarChart3,
      href: "/reportes",
      color: "bg-rose-600 text-white",
      badgeBg: "bg-rose-50 text-rose-900 border-rose-200",
      cta: "Ver Métricas & Cierres",
    },
    {
      id: "tienda",
      title: "Portal Mayorista B2B (E-Commerce)",
      moduleCode: "Módulo 4",
      desc: "Catálogo público para clientes, matriz de compra por cajas cerradas y checkout corporativo con RUC.",
      icon: ShoppingBag,
      href: "/tienda",
      color: "bg-emerald-600 text-white",
      badgeBg: "bg-emerald-50 text-emerald-900 border-emerald-200",
      cta: "Ver Portal de Clientes",
    },
    {
      id: "seguridad",
      title: "Seguridad & Control de Roles (RBAC)",
      moduleCode: "Módulo 1",
      desc: "Autenticación JWT, políticas RLS en Supabase y switch de perfiles para demostración.",
      icon: ShieldCheck,
      href: "/login",
      color: "bg-slate-700 text-white",
      badgeBg: "bg-slate-100 text-slate-900 border-slate-200",
      cta: "Configuración RBAC",
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col justify-between select-none">
      {/* Header Unificado Admin */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-50 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-600 text-white flex items-center justify-center shadow-xs">
              <Flame className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-black text-slate-900 text-base tracking-tight">StarWaska</span>
                <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded bg-slate-900 text-white">
                  Panel de Administración B2B
                </span>
              </div>
              <span className="text-[11px] text-slate-500 block -mt-0.5 font-medium">
                Suite Integrada de Gestión Comercial
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100 border border-slate-200 text-xs">
              <UserCheck className="w-4 h-4 text-emerald-600" />
              <div>
                <span className="font-bold text-slate-900 block leading-none">{adminUser.name}</span>
                <span className="text-[10px] text-slate-500 font-medium">{adminUser.role}</span>
              </div>
            </div>

            <Link
              href="/"
              className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs border border-slate-200 transition-colors flex items-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Cerrar Sesión</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex-1 w-full space-y-8">
        {/* Banner Gerencial */}
        <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-amber-950 text-white p-6 sm:p-8 rounded-2xl shadow-sm border border-slate-700 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl text-center md:text-left">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/20 text-amber-300 text-xs font-bold border border-amber-500/30 backdrop-blur-xs">
              <Building2 className="w-3.5 h-3.5 text-amber-400" />
              <span>Sesión Autenticada de Administrador</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
              Bienvenido al Panel de Control Central
            </h1>
            <p className="text-slate-300 text-xs sm:text-sm leading-relaxed">
              Selecciona el módulo de trabajo operativo que deseas gestionar. Todos los cambios se sincronizan en tiempo real con Supabase y el Kardex valorizado.
            </p>
          </div>

          <div className="flex items-center gap-2 bg-white/10 p-3 rounded-xl backdrop-blur-xs border border-white/10 text-xs text-amber-200 font-medium">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>Base de Datos PostgreSQL (Supabase): <strong>Conectado & Sincronizado</strong></span>
          </div>
        </div>

        {/* Modules Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {modules.map((m) => {
            const Icon = m.icon;
            return (
              <div
                key={m.id}
                className="bg-white rounded-2xl border border-slate-200 shadow-xs hover:shadow-md transition-all duration-200 p-6 flex flex-col justify-between group"
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center shadow-xs ${m.color}`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className={`text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-md border ${m.badgeBg}`}>
                      {m.moduleCode}
                    </span>
                  </div>

                  <h2 className="text-base font-black text-slate-900 mb-1.5 group-hover:text-amber-600 transition-colors">
                    {m.title}
                  </h2>
                  <p className="text-xs text-slate-500 leading-relaxed mb-6">
                    {m.desc}
                  </p>
                </div>

                <Link
                  href={m.href}
                  className="inline-flex items-center justify-between w-full py-2.5 px-4 rounded-xl bg-slate-50 hover:bg-amber-600 hover:text-white text-slate-900 font-bold text-xs transition-all border border-slate-200"
                >
                  <span>{m.cta}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            );
          })}
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-4 text-center text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>StarWaska B2B Suite © 2026 • Universidad Continental</span>
          <span>Desarrollado por: <strong>Efraín Emiliano Portilla Alanoca</strong></span>
        </div>
      </footer>
    </div>
  );
}
