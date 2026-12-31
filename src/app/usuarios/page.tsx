"use client";

import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import type { ManagedUser, UserRole } from "@/types";
import {
  fetchManagedUsers,
  updateManagedUser,
} from "@/lib/services/users-service";
import { AdminLayoutShell } from "@/components/navigation/AdminLayoutShell";
import { UsersTable } from "@/components/users/UsersTable";
import { UserFormModal } from "@/components/users/UserFormModal";
import {
  Users,
  UserPlus,
  UserCheck,
  ShieldCheck,
  ShoppingBag,
  Search,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from "lucide-react";

type StatusFilter = "all" | "active" | "inactive";
type RoleFilter = "all" | UserRole;

export default function UsuariosPage() {
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<RoleFilter>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<ManagedUser | null>(null);
  const [togglingUserId, setTogglingUserId] = useState<string | null>(null);
  const [togglingOrderUserId, setTogglingOrderUserId] = useState<string | null>(null);

  const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isMountedRef = useRef(true);

  const showToast = useCallback((type: "success" | "error", message: string) => {
    setToast({ type, message });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      if (isMountedRef.current) setToast(null);
      toastTimerRef.current = null;
    }, 3500);
  }, []);

  const loadUsers = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    const res = await fetchManagedUsers();
    if (!isMountedRef.current) return;

    if (!res.success) {
      setLoadError(res.error || "No se pudo cargar la lista de usuarios.");
      setUsers([]);
    } else {
      setUsers(res.users);
      setCurrentUserId(res.currentUserId);
    }
    setIsLoading(false);
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    loadUsers();
    return () => {
      isMountedRef.current = false;
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
        toastTimerRef.current = null;
      }
    };
  }, [loadUsers]);

  const stats = useMemo(() => {
    const total = users.length;
    const active = users.filter((u) => u.is_active).length;
    const staff = users.filter((u) => u.role !== "customer").length;
    const customers = users.filter((u) => u.role === "customer").length;
    const pendingApproval = users.filter((u) => u.role === "customer" && !u.can_order).length;
    return { total, active, staff, customers, pendingApproval };
  }, [users]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== "all" && u.role !== roleFilter) return false;
      if (statusFilter === "active" && !u.is_active) return false;
      if (statusFilter === "inactive" && u.is_active) return false;
      if (q) {
        const matchName = u.full_name.toLowerCase().includes(q);
        const matchEmail = u.email.toLowerCase().includes(q);
        const matchPhone = (u.phone || "").toLowerCase().includes(q);
        const matchCompany = (u.company_name || "").toLowerCase().includes(q);
        const matchDoc = (u.document_number || "").toLowerCase().includes(q);
        return matchName || matchEmail || matchPhone || matchCompany || matchDoc;
      }
      return true;
    });
  }, [users, searchQuery, roleFilter, statusFilter]);

  const handleOpenCreate = () => {
    setEditingUser(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (user: ManagedUser) => {
    setEditingUser(user);
    setIsModalOpen(true);
  };

  const handleSavedUser = (savedUser: ManagedUser, isEdit: boolean) => {
    setUsers((prev) => {
      if (isEdit) {
        return prev.map((item) => (item.id === savedUser.id ? savedUser : item));
      }
      return [savedUser, ...prev];
    });
    setIsModalOpen(false);
    setEditingUser(null);
    showToast(
      "success",
      isEdit
        ? `Usuario ${savedUser.full_name} actualizado correctamente.`
        : `Usuario ${savedUser.full_name} creado con éxito.`
    );
  };

  const handleToggleActive = async (user: ManagedUser) => {
    if (togglingUserId) return;
    setTogglingUserId(user.id);

    const nextActive = !user.is_active;
    const res = await updateManagedUser(user.id, { is_active: nextActive });

    if (!isMountedRef.current) return;
    setTogglingUserId(null);

    if (!res.success || !res.user) {
      showToast("error", res.error || "No se pudo cambiar el estado del usuario.");
      return;
    }

    setUsers((prev) => prev.map((item) => (item.id === res.user!.id ? res.user! : item)));
    showToast(
      "success",
      nextActive
        ? `Cuenta de ${res.user.full_name} reactivada.`
        : `Cuenta de ${res.user.full_name} desactivada.`
    );
  };

  const handleToggleCanOrder = async (user: ManagedUser) => {
    if (togglingOrderUserId) return;
    setTogglingOrderUserId(user.id);

    const nextCanOrder = !user.can_order;
    const res = await updateManagedUser(user.id, { can_order: nextCanOrder });

    if (!isMountedRef.current) return;
    setTogglingOrderUserId(null);

    if (!res.success || !res.user) {
      showToast("error", res.error || "No se pudo actualizar el permiso de pedidos.");
      return;
    }

    setUsers((prev) => prev.map((item) => (item.id === res.user!.id ? res.user! : item)));
    showToast(
      "success",
      nextCanOrder
        ? `${res.user.full_name} habilitado para realizar pedidos B2B.`
        : `Permiso de pedidos revocado para ${res.user.full_name}.`
    );
  };

  return (
    <AdminLayoutShell
      activeTitle="Gestión de Usuarios & Roles RBAC"
      activeSubtitle="Administración centralizada de personal operativo y accesos del sistema"
    >
      <div className="space-y-6">
        {/* Toast feedback */}
        {toast && (
          <div
            role={toast.type === "error" ? "alert" : "status"}
            className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl border shadow-lg text-xs font-bold flex items-center gap-2 ${
              toast.type === "success"
                ? "bg-white text-emerald-800 border-emerald-200"
                : "bg-white text-rose-700 border-rose-200"
            }`}
          >
            {toast.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
            )}
            <span>{toast.message}</span>
          </div>
        )}

        {/* Page Actions Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-black text-slate-900 tracking-tight">
              Directorio de Usuarios
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Crea cajeros, repartidores y administradores, asigna roles y controla accesos activos.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadUsers}
              disabled={isLoading}
              className="px-3 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-bold flex items-center gap-1.5 shadow-sm transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />
              <span>Actualizar</span>
            </button>

            <button
              type="button"
              onClick={handleOpenCreate}
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition-colors"
            >
              <UserPlus className="w-4 h-4 text-amber-400" />
              <span>Nuevo Usuario</span>
            </button>
          </div>
        </div>

        {/* KPIs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[11px] font-bold uppercase text-slate-500 block">
                Total Usuarios
              </span>
              <span className="text-xl font-black text-slate-900 font-mono">
                {stats.total}
              </span>
            </div>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center">
              <UserCheck className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[11px] font-bold uppercase text-slate-500 block">
                Cuentas Activas
              </span>
              <span className="text-xl font-black text-emerald-700 font-mono">
                {stats.active}
              </span>
            </div>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[11px] font-bold uppercase text-slate-500 block">
                Personal Interno
              </span>
              <span className="text-xl font-black text-slate-900 font-mono">
                {stats.staff}
              </span>
            </div>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 border border-blue-200 flex items-center justify-center">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[11px] font-bold uppercase text-slate-500 block">
                Clientes Tienda
              </span>
              <span className="text-xl font-black text-slate-900 font-mono">
                {stats.customers}
              </span>
              {stats.pendingApproval > 0 && (
                <span className="text-[11px] font-bold text-amber-800 block">
                  {stats.pendingApproval} pendiente(s) de aprobar
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar por nombre, correo o teléfono..."
              className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as RoleFilter)}
              aria-label="Filtrar por rol"
              className="bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
            >
              <option value="all">Todos los Roles</option>
              <option value="admin">Administrador</option>
              <option value="cashier">Cajero POS</option>
              <option value="driver">Repartidor</option>
              <option value="customer">Cliente</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
              aria-label="Filtrar por estado"
              className="bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
            >
              <option value="all">Todos los Estados</option>
              <option value="active">Solo Activos</option>
              <option value="inactive">Solo Inactivos</option>
            </select>
          </div>
        </div>

        {/* Error / Loading / Table */}
        {loadError ? (
          <div
            role="alert"
            className="bg-white p-6 rounded-2xl border border-rose-200 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4"
          >
            <div className="flex items-center gap-3 text-rose-700">
              <AlertCircle className="w-6 h-6 flex-shrink-0 text-rose-600" />
              <div>
                <p className="text-sm font-bold">No se pudo cargar el módulo de usuarios</p>
                <p className="text-xs text-rose-600 mt-0.5">{loadError}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={loadUsers}
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold"
            >
              Reintentar
            </button>
          </div>
        ) : isLoading ? (
          <div className="bg-white p-12 rounded-2xl border border-slate-200 shadow-sm flex flex-col items-center justify-center text-slate-500 gap-2">
            <Loader2 className="w-7 h-7 animate-spin text-amber-600" />
            <span className="text-xs font-semibold">Cargando directorio de usuarios...</span>
          </div>
        ) : (
          <UsersTable
            users={filteredUsers}
            currentUserId={currentUserId}
            togglingUserId={togglingUserId}
            togglingOrderUserId={togglingOrderUserId}
            onEdit={handleOpenEdit}
            onToggleActive={handleToggleActive}
            onToggleCanOrder={handleToggleCanOrder}
          />
        )}
      </div>

      <UserFormModal
        isOpen={isModalOpen}
        editingUser={editingUser}
        currentUserId={currentUserId}
        onClose={() => {
          setIsModalOpen(false);
          setEditingUser(null);
        }}
        onSaved={handleSavedUser}
      />
    </AdminLayoutShell>
  );
}
