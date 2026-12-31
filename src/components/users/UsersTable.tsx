"use client";

import type { ManagedUser, UserRole } from "@/types";
import { ROLE_LABELS } from "@/lib/services/auth-service";
import { formatCurrency, formatDatePeru } from "@/lib/utils";
import {
  ShieldCheck,
  Store,
  Truck,
  User as UserIcon,
  Phone,
  Pencil,
  UserCheck,
  UserX,
  Loader2,
  Users,
  CheckCircle2,
  Clock,
} from "lucide-react";

interface UsersTableProps {
  users: ManagedUser[];
  currentUserId: string | null;
  togglingUserId: string | null;
  togglingOrderUserId: string | null;
  onEdit: (user: ManagedUser) => void;
  onToggleActive: (user: ManagedUser) => void;
  onToggleCanOrder: (user: ManagedUser) => void;
}

const ROLE_BADGE_STYLES: Record<
  UserRole,
  { className: string; icon: React.ElementType; shortLabel: string }
> = {
  admin: {
    className: "bg-amber-50 text-amber-900 border-amber-200",
    icon: ShieldCheck,
    shortLabel: "Administrador",
  },
  cashier: {
    className: "bg-emerald-50 text-emerald-800 border-emerald-200",
    icon: Store,
    shortLabel: "Cajero POS",
  },
  driver: {
    className: "bg-purple-50 text-purple-800 border-purple-200",
    icon: Truck,
    shortLabel: "Repartidor",
  },
  customer: {
    className: "bg-slate-100 text-slate-700 border-slate-200",
    icon: UserIcon,
    shortLabel: "Cliente",
  },
};

function getInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return (words[0][0] + words[1][0]).toUpperCase();
  }
  return (name.slice(0, 2) || "US").toUpperCase();
}

export function UsersTable({
  users,
  currentUserId,
  togglingUserId,
  togglingOrderUserId,
  onEdit,
  onToggleActive,
  onToggleCanOrder,
}: UsersTableProps) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      {/* Mobile Cards View (< md) */}
      <div className="md:hidden divide-y divide-slate-200">
        {users.length === 0 ? (
          <div className="py-12 px-4 text-center text-slate-500">
            <Users className="w-9 h-9 mx-auto mb-2 text-slate-300" />
            <p className="font-bold text-slate-700">No se encontraron usuarios</p>
            <p className="text-xs text-slate-400 mt-0.5">
              Ajusta los filtros de búsqueda o registra un nuevo integrante.
            </p>
          </div>
        ) : (
          users.map((u) => {
            const isSelf = currentUserId === u.id;
            const isBusy = togglingUserId === u.id || togglingOrderUserId === u.id;
            const roleMeta = ROLE_BADGE_STYLES[u.role] || ROLE_BADGE_STYLES.customer;
            const RoleIcon = roleMeta.icon;

            return (
              <div
                key={u.id}
                className={`p-4 space-y-3 ${!u.is_active ? "bg-slate-50/70" : "bg-white"}`}
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center text-xs font-black border flex-shrink-0 ${
                        u.is_active
                          ? "bg-amber-50 text-amber-900 border-amber-200"
                          : "bg-slate-100 text-slate-500 border-slate-200"
                      }`}
                    >
                      {getInitials(u.full_name)}
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 text-sm truncate">
                        {u.full_name} {isSelf && <span className="text-[10px] text-amber-700">(Tú)</span>}
                      </p>
                      <p className="text-xs text-slate-500 truncate">{u.email}</p>
                    </div>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border flex-shrink-0 ${roleMeta.className}`}
                  >
                    <RoleIcon className="w-3 h-3" />
                    <span>{roleMeta.shortLabel}</span>
                  </span>
                </div>

                {/* Ficha B2B + Teléfono */}
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 text-xs">
                  {u.company_name && (
                    <p className="font-bold text-slate-800">{u.company_name}</p>
                  )}
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600">
                    {u.document_number && (
                      <span className="font-mono font-semibold">
                        {(u.document_type || "DOC").toUpperCase()}: {u.document_number}
                      </span>
                    )}
                    {u.phone && (
                      <span className="inline-flex items-center gap-1 font-mono">
                        <Phone className="w-3 h-3 text-slate-400" />
                        {u.phone}
                      </span>
                    )}
                    {u.credit_enabled && Number(u.credit_limit) > 0 && (
                      <span className="font-mono font-bold text-emerald-700">
                        Crédito: {formatCurrency(Number(u.credit_limit))}
                      </span>
                    )}
                  </div>
                </div>

                {/* Aprobación rápida B2B en 1 toque */}
                {u.role === "customer" && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => onToggleCanOrder(u)}
                    className={`w-full py-2.5 px-3 rounded-xl text-xs font-bold border flex items-center justify-center gap-2 transition-colors disabled:opacity-50 ${
                      u.can_order
                        ? "bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200"
                        : "bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-300"
                    }`}
                  >
                    {togglingOrderUserId === u.id ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : u.can_order ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    ) : (
                      <Clock className="w-4 h-4 text-amber-600" />
                    )}
                    <span>
                      {u.can_order
                        ? "Habilitado para pedir (Tocar para pausar)"
                        : "Pendiente — Tocar para aprobar pedidos"}
                    </span>
                  </button>
                )}

                {/* Acciones */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onEdit(u)}
                    disabled={isBusy}
                    className="py-2.5 px-3 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-bold flex items-center justify-center gap-1.5"
                  >
                    <Pencil className="w-3.5 h-3.5 text-amber-600" />
                    <span>Editar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleActive(u)}
                    disabled={isBusy || isSelf}
                    className={`py-2.5 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-40 ${
                      u.is_active
                        ? "bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200"
                        : "bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200"
                    }`}
                  >
                    {togglingUserId === u.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : u.is_active ? (
                      <>
                        <UserX className="w-3.5 h-3.5" />
                        <span>Desactivar</span>
                      </>
                    ) : (
                      <>
                        <UserCheck className="w-3.5 h-3.5" />
                        <span>Activar</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Desktop Table View (>= md) */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-left text-xs text-slate-700">
          <thead className="bg-slate-50 text-slate-600 font-bold uppercase tracking-wider text-[10px] border-b border-slate-200">
            <tr>
              <th className="py-3 px-4">Usuario</th>
              <th className="py-3 px-4">Rol & Acceso</th>
              <th className="py-3 px-4">Ficha B2B / Pedidos</th>
              <th className="py-3 px-4">Teléfono</th>
              <th className="py-3 px-4 text-center">Estado</th>
              <th className="py-3 px-4">Último Acceso</th>
              <th className="py-3 px-4 text-right">Acciones</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-200">
            {users.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-12 text-center text-slate-500">
                  <Users className="w-9 h-9 mx-auto mb-2 text-slate-300" />
                  <p className="font-bold text-slate-700">No se encontraron usuarios</p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Ajusta los filtros de búsqueda o registra un nuevo integrante.
                  </p>
                </td>
              </tr>
            ) : (
              users.map((u) => {
                const isSelf = currentUserId === u.id;
                const isBusy = togglingUserId === u.id || togglingOrderUserId === u.id;
                const roleMeta = ROLE_BADGE_STYLES[u.role] || ROLE_BADGE_STYLES.customer;
                const RoleIcon = roleMeta.icon;

                return (
                  <tr
                    key={u.id}
                    className={`hover:bg-slate-50/80 transition-colors ${
                      !u.is_active ? "bg-slate-50/50" : ""
                    }`}
                  >
                    {/* Usuario & Correo */}
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3 min-w-[200px]">
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center font-black text-xs border flex-shrink-0 ${
                            u.is_active
                              ? "bg-amber-50 text-amber-900 border-amber-200"
                              : "bg-slate-100 text-slate-400 border-slate-200"
                          }`}
                        >
                          {getInitials(u.full_name)}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`font-bold text-sm truncate ${
                                u.is_active ? "text-slate-900" : "text-slate-500 line-through"
                              }`}
                            >
                              {u.full_name}
                            </span>
                            {isSelf && (
                              <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-bold uppercase">
                                Tú
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] text-slate-500 font-mono block truncate">
                            {u.email}
                          </span>
                        </div>
                      </div>
                    </td>

                    {/* Rol */}
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        title={ROLE_LABELS[u.role] || u.role}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${roleMeta.className}`}
                      >
                        <RoleIcon className="w-3.5 h-3.5" />
                        <span>{roleMeta.shortLabel}</span>
                      </span>
                    </td>

                    {/* Ficha B2B & Casilla Habilitado para Pedir */}
                    <td className="py-3 px-4">
                      {u.role === "customer" ? (
                        <div className="space-y-1.5 min-w-[180px]">
                          <button
                            type="button"
                            onClick={() => onToggleCanOrder(u)}
                            disabled={isBusy || togglingOrderUserId === u.id}
                            title="Marcar o desmarcar permiso comercial para realizar pedidos"
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-bold transition-colors disabled:opacity-50 ${
                              u.can_order
                                ? "bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200"
                                : "bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-300"
                            }`}
                          >
                            {togglingOrderUserId === u.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : u.can_order ? (
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Clock className="w-3.5 h-3.5 text-amber-600" />
                            )}
                            <span>{u.can_order ? "Habilitado para pedir" : "Pendiente aprobar"}</span>
                          </button>

                          {(u.company_name || u.document_number) && (
                            <p className="text-[11px] text-slate-600 truncate max-w-[220px]">
                              {u.company_name ? `${u.company_name} · ` : ""}
                              {u.document_type && u.document_number
                                ? `${u.document_type.toUpperCase()} ${u.document_number}`
                                : ""}
                            </p>
                          )}

                          {u.credit_enabled && (
                            <span className="inline-block px-2 py-0.5 rounded bg-blue-50 text-blue-800 border border-blue-200 text-[10px] font-bold font-mono">
                              Crédito 30d: {formatCurrency(u.credit_limit)}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400 italic">Personal interno</span>
                      )}
                    </td>

                    {/* Teléfono */}
                    <td className="py-3 px-4 whitespace-nowrap">
                      {u.phone ? (
                        <span className="inline-flex items-center gap-1.5 font-mono text-slate-700">
                          <Phone className="w-3.5 h-3.5 text-slate-400" />
                          <span>{u.phone}</span>
                        </span>
                      ) : (
                        <span className="text-slate-400 italic">Sin teléfono</span>
                      )}
                    </td>

                    {/* Estado */}
                    <td className="py-3 px-4 text-center whitespace-nowrap">
                      {u.is_active ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                          <span>Activo</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                          <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                          <span>Inactivo</span>
                        </span>
                      )}
                    </td>

                    {/* Último Acceso */}
                    <td className="py-3 px-4 whitespace-nowrap font-mono text-[11px] text-slate-600">
                      {u.last_sign_in_at ? (
                        formatDatePeru(u.last_sign_in_at)
                      ) : (
                        <span className="text-slate-400 font-sans italic">Nunca ingresó</span>
                      )}
                    </td>

                    {/* Acciones */}
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => onEdit(u)}
                          disabled={isBusy}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 font-bold text-xs transition-colors shadow-sm disabled:opacity-50"
                          title="Editar perfil, rol o restablecer contraseña"
                        >
                          <Pencil className="w-3.5 h-3.5 text-amber-600" />
                          <span>Editar</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onToggleActive(u)}
                          disabled={isSelf || isBusy}
                          title={
                            isSelf
                              ? "No puedes desactivar tu propia sesión de administrador"
                              : u.is_active
                              ? "Desactivar acceso del usuario"
                              : "Reactivar acceso del usuario"
                          }
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border font-bold text-xs transition-colors shadow-sm disabled:opacity-40 disabled:cursor-not-allowed ${
                            u.is_active
                              ? "bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200"
                              : "bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200"
                          }`}
                        >
                          {isBusy ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : u.is_active ? (
                            <UserX className="w-3.5 h-3.5" />
                          ) : (
                            <UserCheck className="w-3.5 h-3.5" />
                          )}
                          <span>{u.is_active ? "Desactivar" : "Activar"}</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
