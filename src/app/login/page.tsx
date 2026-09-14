"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { UserRole } from "@/types";
import { 
  Flame, 
  Lock, 
  Mail, 
  ShieldCheck, 
  ArrowLeft, 
  UserCheck, 
  Store, 
  Truck, 
  User, 
  CheckCircle2, 
  KeyRound,
  Sparkles,
  Zap
} from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("admin@starwaska.pe");
  const [password, setPassword] = useState("********");
  const [selectedRole, setSelectedRole] = useState<UserRole>("admin");
  const [isLoading, setIsLoading] = useState(false);
  const [notification, setNotification] = useState<string | null>(null);

  const rolesConfig: { role: UserRole; title: string; email: string; desc: string; icon: React.ElementType; redirect: string }[] = [
    {
      role: "admin",
      title: "Administrador Gerencial",
      email: "admin@starwaska.pe",
      desc: "Acceso total a Kardex, inventario, reportes gerenciales y configuración.",
      icon: ShieldCheck,
      redirect: "/admin",
    },
    {
      role: "cashier",
      title: "Cajero Mostrador POS",
      email: "cajero@starwaska.pe",
      desc: "Apertura de turno, cobros en mostrador POS, emisión de tickets y lector láser.",
      icon: Store,
      redirect: "/pos",
    },
    {
      role: "driver",
      title: "Repartidor Logístico",
      email: "repartidor@starwaska.pe",
      desc: "Recepción de órdenes asignadas, actualización de estado en ruta y cobros delivery.",
      icon: Truck,
      redirect: "/delivery",
    },
    {
      role: "customer",
      title: "Cliente Registrado",
      email: "cliente@gmail.com",
      desc: "Catálogo público, historial de pedidos a domicilio y seguimiento en vivo.",
      icon: User,
      redirect: "/",
    },
  ];

  // Auto-detect role based on typed email or keyword
  useEffect(() => {
    const clean = email.toLowerCase().trim();
    if (clean.includes("cajero") || clean.includes("pos") || clean.includes("caja")) {
      setSelectedRole("cashier");
    } else if (clean.includes("repartidor") || clean.includes("driver") || clean.includes("moto") || clean.includes("delivery")) {
      setSelectedRole("driver");
    } else if (clean.includes("cliente") || clean.includes("user") || clean.includes("gmail") || clean.includes("hotmail")) {
      setSelectedRole("customer");
    } else if (clean.includes("admin") || clean.includes("gerente") || clean.includes("starwaska")) {
      setSelectedRole("admin");
    }
  }, [email]);

  const handleSelectFastRole = (config: typeof rolesConfig[0]) => {
    setSelectedRole(config.role);
    setEmail(config.email);
    setPassword("password123");
  };

  const activeConfig = rolesConfig.find((r) => r.role === selectedRole) || rolesConfig[0];

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    const targetUrl = activeConfig.redirect;

    setTimeout(() => {
      setIsLoading(false);
      setNotification(`✅ Sesión autenticada como [${activeConfig.title}]. Redirigiendo a su panel...`);
      setTimeout(() => {
        router.push(targetUrl);
      }, 800);
    }, 600);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col justify-between select-none">
      {/* Toast Notification */}
      {notification && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-xl text-xs font-bold shadow-xl flex items-center gap-2 animate-in fade-in slide-in-from-top-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{notification}</span>
        </div>
      )}

      {/* Header */}
      <header className="p-4 max-w-7xl mx-auto w-full flex items-center justify-between">
        <Link
          href="/"
          className="p-2 rounded-lg bg-white hover:bg-slate-100 text-slate-700 hover:text-slate-900 transition-colors border border-slate-200 flex items-center gap-2 text-xs font-bold shadow-2xs"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Volver a la Tienda</span>
        </Link>

        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-500 font-semibold">StarWaska Security Gateway</span>
          <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
            Módulo 1 • RBAC
          </span>
        </div>
      </header>

      {/* Center Auth Card */}
      <main className="flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-xl bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden">
          {/* Top Brand Banner */}
          <div className="p-6 bg-slate-50 border-b border-slate-200 text-center space-y-1">
            <div className="w-12 h-12 rounded-xl bg-amber-600 text-white flex items-center justify-center mx-auto mb-2 shadow-sm">
              <Flame className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-black text-slate-900 tracking-tight">
              Autenticación & Asignación Automática de Rol
            </h1>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              El sistema identifica automáticamente tu perfil y te redirige a tu módulo de trabajo correspondiente.
            </p>
          </div>

          {/* Form */}
          <div className="p-6 space-y-5">
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700">Correo Electrónico Corporativo / Usuario</label>
                <div className="relative">
                  <Mail className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Ej: admin@starwaska.pe, cajero@starwaska.pe..."
                    className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:bg-white focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700">Contraseña de Seguridad</label>
                <div className="relative">
                  <Lock className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:bg-white focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 font-mono"
                  />
                </div>
              </div>

              {/* Dynamic Auto-Detected Role Preview */}
              <div className="p-3.5 bg-amber-50/70 border border-amber-200 rounded-xl flex items-center justify-between gap-3 animate-in fade-in">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-lg bg-amber-600 text-white font-bold">
                    <Zap className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-[10px] font-extrabold uppercase text-amber-800 tracking-wider block">
                      Rol Detectado Automáticamente:
                    </span>
                    <span className="text-xs font-black text-slate-900">
                      {activeConfig.title}
                    </span>
                  </div>
                </div>

                <span className="text-[11px] font-bold text-slate-600 bg-white px-2.5 py-1 rounded border border-amber-200 font-mono">
                  Destino: {activeConfig.redirect}
                </span>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-xs transition-all"
              >
                <KeyRound className="w-4 h-4 text-amber-400" />
                <span>{isLoading ? "Autenticando credenciales..." : `Ingresar como ${activeConfig.title}`}</span>
              </button>
            </form>

            {/* Quick Demo Selector */}
            <div className="space-y-2 pt-3 border-t border-slate-200">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-amber-600" />
                <span>Credenciales de Demostración Rápida:</span>
              </span>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {rolesConfig.map((r) => {
                  const Icon = r.icon;
                  const isSelected = selectedRole === r.role;
                  return (
                    <button
                      key={r.role}
                      type="button"
                      onClick={() => handleSelectFastRole(r)}
                      className={`p-2 rounded-xl border text-left flex flex-col items-start gap-1 transition-all ${
                        isSelected
                          ? "bg-amber-600 text-white border-amber-600 shadow-xs"
                          : "bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200"
                      }`}
                    >
                      <Icon className={`w-3.5 h-3.5 ${isSelected ? "text-white" : "text-slate-500"}`} />
                      <span className="text-[11px] font-bold leading-tight truncate w-full">{r.title}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="p-4 text-center text-xs text-slate-500 border-t border-slate-200 bg-white">
        <span>StarWaska Security Protocol • Asignatura: Ingeniería Web</span>
      </footer>
    </div>
  );
}
