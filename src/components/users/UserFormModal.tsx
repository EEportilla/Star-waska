"use client";

import { useState, useEffect, useRef } from "react";
import type { DocumentType, ManagedUser, UserRole } from "@/types";
import {
  createManagedUser,
  updateManagedUser,
} from "@/lib/services/users-service";
import {
  X,
  UserPlus,
  UserCog,
  Mail,
  Lock,
  Phone,
  Shield,
  Eye,
  EyeOff,
  AlertCircle,
  Loader2,
} from "lucide-react";

interface UserFormModalProps {
  isOpen: boolean;
  editingUser: ManagedUser | null;
  currentUserId: string | null;
  onClose: () => void;
  onSaved: (user: ManagedUser, isEdit: boolean) => void;
}

const ROLE_OPTIONS: Array<{ value: UserRole; label: string; helper: string }> = [
  {
    value: "admin",
    label: "Administrador Gerencial",
    helper: "Acceso total: Dashboard, POS, Inventario, Delivery, Reportes y Usuarios.",
  },
  {
    value: "cashier",
    label: "Cajero Mostrador POS",
    helper: "Acceso exclusivo al Punto de Venta (/pos) y Tienda pública.",
  },
  {
    value: "driver",
    label: "Repartidor Logístico",
    helper: "Acceso a Despachos (/delivery). Registra su teléfono para llamadas y WhatsApp.",
  },
  {
    value: "customer",
    label: "Cliente B2B / Minorista",
    helper: "Acceso solo a la Tienda pública (/tienda) sin paneles internos.",
  },
];

export function UserFormModal({
  isOpen,
  editingUser,
  currentUserId,
  onClose,
  onSaved,
}: UserFormModalProps) {
  const isEdit = Boolean(editingUser);
  const isSelf = Boolean(editingUser && currentUserId && editingUser.id === currentUserId);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState<UserRole>("cashier");
  const [isActive, setIsActive] = useState(true);
  const [canOrder, setCanOrder] = useState(true);
  const [documentType, setDocumentType] = useState<"" | DocumentType>("");
  const [documentNumber, setDocumentNumber] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [businessType, setBusinessType] = useState("");
  const [defaultAddress, setDefaultAddress] = useState("");
  const [defaultDistrict, setDefaultDistrict] = useState("");
  const [creditEnabled, setCreditEnabled] = useState(false);
  const [creditLimit, setCreditLimit] = useState("0");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    if (editingUser) {
      setFullName(editingUser.full_name || "");
      setEmail(editingUser.email || "");
      setPhone(editingUser.phone || "");
      setRole(editingUser.role);
      setIsActive(editingUser.is_active);
      setCanOrder(editingUser.can_order);
      setDocumentType(editingUser.document_type || "");
      setDocumentNumber(editingUser.document_number || "");
      setCompanyName(editingUser.company_name || "");
      setBusinessType(editingUser.business_type || "");
      setDefaultAddress(editingUser.default_address || "");
      setDefaultDistrict(editingUser.default_district || "");
      setCreditEnabled(editingUser.credit_enabled);
      setCreditLimit(String(editingUser.credit_limit ?? 0));
    } else {
      setFullName("");
      setEmail("");
      setPhone("");
      setRole("cashier");
      setIsActive(true);
      setCanOrder(true);
      setDocumentType("");
      setDocumentNumber("");
      setCompanyName("");
      setBusinessType("");
      setDefaultAddress("");
      setDefaultDistrict("");
      setCreditEnabled(false);
      setCreditLimit("0");
    }
    setPassword("");
    setShowPassword(false);
    setErrorMessage(null);
    setIsSaving(false);
  }, [isOpen, editingUser]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isSaving) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, isSaving, onClose]);

  if (!isOpen) return null;

  const selectedRoleHelper =
    ROLE_OPTIONS.find((opt) => opt.value === role)?.helper || "";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;

    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim().toLowerCase();
    const trimmedPhone = phone.trim();

    if (trimmedName.length < 2) {
      setErrorMessage("Ingresa el nombre completo (mínimo 2 caracteres).");
      return;
    }

    if (!isEdit && (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail))) {
      setErrorMessage("Ingresa un correo electrónico válido.");
      return;
    }

    if (!isEdit && password.length < 8) {
      setErrorMessage("La contraseña inicial debe tener al menos 8 caracteres.");
      return;
    }

    if (isEdit && password.length > 0 && password.length < 8) {
      setErrorMessage("La nueva contraseña debe tener al menos 8 caracteres.");
      return;
    }

    const cleanDocDigits = documentNumber.replace(/\D/g, "");
    if (documentType === "dni" && cleanDocDigits.length !== 8) {
      setErrorMessage("El DNI debe tener exactamente 8 dígitos numéricos.");
      return;
    }
    if (documentType === "ruc" && cleanDocDigits.length !== 11) {
      setErrorMessage("El RUC debe tener exactamente 11 dígitos numéricos.");
      return;
    }

    const parsedCreditLimit = Number(creditLimit || "0");
    if (creditEnabled && (!Number.isFinite(parsedCreditLimit) || parsedCreditLimit < 0)) {
      setErrorMessage("El límite de crédito debe ser un monto válido mayor o igual a 0.");
      return;
    }

    setIsSaving(true);
    setErrorMessage(null);

    const b2bPayload =
      role === "customer"
        ? {
            can_order: canOrder,
            document_type: documentType || null,
            document_number: documentType ? cleanDocDigits : null,
            company_name: companyName.trim() || null,
            business_type: businessType.trim() || null,
            default_address: defaultAddress.trim() || null,
            default_district: defaultDistrict.trim() || null,
            credit_enabled: creditEnabled,
            credit_limit: creditEnabled ? parsedCreditLimit : 0,
          }
        : {
            can_order: true,
            credit_enabled: false,
            credit_limit: 0,
          };

    const result = isEdit && editingUser
      ? await updateManagedUser(editingUser.id, {
          full_name: trimmedName,
          phone: trimmedPhone || null,
          role: isSelf ? editingUser.role : role,
          is_active: isSelf ? true : isActive,
          ...b2bPayload,
          ...(password ? { password } : {}),
        })
      : await createManagedUser({
          email: trimmedEmail,
          password,
          full_name: trimmedName,
          phone: trimmedPhone || null,
          role,
          is_active: isActive,
          ...b2bPayload,
        });

    if (!isMountedRef.current) return;

    if (!result.success || !result.user) {
      setIsSaving(false);
      setErrorMessage(result.error || "No se pudo guardar el usuario.");
      return;
    }

    setIsSaving(false);
    onSaved(result.user, isEdit);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="user-form-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm"
    >
      <div className="w-full max-w-lg bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header B2B Light UI */}
        <div className="p-5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 border border-amber-200 flex items-center justify-center flex-shrink-0">
              {isEdit ? <UserCog className="w-5 h-5" /> : <UserPlus className="w-5 h-5" />}
            </div>
            <div>
              <h2
                id="user-form-modal-title"
                className="text-base font-black text-slate-900 tracking-tight"
              >
                {isEdit ? "Editar Usuario & Permisos" : "Registrar Nuevo Usuario"}
              </h2>
              <p className="text-xs text-slate-500">
                {isEdit
                  ? "Actualiza perfil, rol RBAC, estado o restablece la contraseña."
                  : "Crea una cuenta corporativa con acceso inmediato según su rol."}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            aria-label="Cerrar formulario de usuario"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 transition-colors disabled:opacity-40"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
          {errorMessage && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-600" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Nombre completo */}
          <div>
            <label
              htmlFor="user-full-name"
              className="text-xs font-bold text-slate-700 block mb-1"
            >
              Nombre Completo *
            </label>
            <input
              id="user-full-name"
              type="text"
              required
              maxLength={120}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Ej. Carlos Mendoza (Caja 02)"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
            />
          </div>

          {/* Correo & Teléfono */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="user-email"
                className="text-xs font-bold text-slate-700 block mb-1"
              >
                Correo Electrónico *
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  id="user-email"
                  type="email"
                  required
                  disabled={isEdit}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="usuario@starwaska.pe"
                  className={`w-full pl-9 pr-3 py-2 text-sm border rounded-xl focus:outline-none ${
                    isEdit
                      ? "bg-slate-100 border-slate-200 text-slate-500 cursor-not-allowed font-mono text-xs"
                      : "bg-white border-slate-300 text-slate-900 focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                  }`}
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="user-phone"
                className="text-xs font-bold text-slate-700 block mb-1"
              >
                Teléfono {role === "driver" ? "(Recomendado)" : "(Opcional)"}
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  id="user-phone"
                  type="tel"
                  maxLength={20}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Ej. 987654321"
                  className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 placeholder-slate-400 font-mono focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                />
              </div>
            </div>
          </div>

          {/* Rol RBAC */}
          <div>
            <label
              htmlFor="user-role"
              className="text-xs font-bold text-slate-700 block mb-1"
            >
              Rol Operativo (RBAC) *
            </label>
            <div className="relative">
              <Shield className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <select
                id="user-role"
                value={role}
                disabled={isSelf}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className={`w-full pl-9 pr-3 py-2 text-sm border rounded-xl font-semibold focus:outline-none ${
                  isSelf
                    ? "bg-slate-100 border-slate-200 text-slate-500 cursor-not-allowed"
                    : "bg-white border-slate-300 text-slate-900 focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                }`}
              >
                {ROLE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              {isSelf
                ? "Por seguridad, no puedes cambiar tu propio rol de administrador."
                : selectedRoleHelper}
            </p>
          </div>

          {/* Contraseña */}
          <div>
            <label
              htmlFor="user-password"
              className="text-xs font-bold text-slate-700 block mb-1"
            >
              {isEdit ? "Nueva Contraseña (Opcional — dejar vacío para mantener)" : "Contraseña Inicial *"}
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                id="user-password"
                type={showPassword ? "text" : "password"}
                required={!isEdit}
                minLength={isEdit ? undefined : 8}
                maxLength={72}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={isEdit ? "Mínimo 8 caracteres para restablecer" : "Mínimo 8 caracteres"}
                className="w-full pl-9 pr-10 py-2 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Ficha Comercial B2B (solo para rol customer) */}
          {role === "customer" && (
            <div className="p-4 rounded-xl bg-amber-50/60 border border-amber-200 space-y-3">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-amber-200/70">
                <div>
                  <span className="text-xs font-black text-slate-900 uppercase tracking-wider block">
                    Aprobación Comercial & Ficha B2B
                  </span>
                  <span className="text-[11px] text-slate-600">
                    Controla si este cliente puede realizar pedidos y pre-llena sus comprobantes.
                  </span>
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-bold text-emerald-900 bg-white px-2.5 py-1.5 rounded-lg border border-emerald-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={canOrder}
                    onChange={(e) => setCanOrder(e.target.checked)}
                    className="w-4 h-4 accent-emerald-600 cursor-pointer"
                  />
                  <span>Habilitado para pedir</span>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="user-doc-type" className="text-xs font-bold text-slate-700 block mb-1">
                    Comprobante Habitual
                  </label>
                  <select
                    id="user-doc-type"
                    value={documentType}
                    onChange={(e) => {
                      const nextType = e.target.value as "" | DocumentType;
                      setDocumentType(nextType);
                      if (!nextType) setDocumentNumber("");
                    }}
                    className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-xl text-slate-900"
                  >
                    <option value="">Sin especificar</option>
                    <option value="dni">Boleta (DNI - 8 dígitos)</option>
                    <option value="ruc">Factura B2B (RUC - 11 dígitos)</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="user-doc-num" className="text-xs font-bold text-slate-700 block mb-1">
                    Nro. Documento (DNI / RUC)
                  </label>
                  <input
                    id="user-doc-num"
                    type="text"
                    inputMode="numeric"
                    disabled={!documentType}
                    maxLength={documentType === "dni" ? 8 : 11}
                    value={documentNumber}
                    onChange={(e) => setDocumentNumber(e.target.value.replace(/\D/g, ""))}
                    placeholder={documentType === "ruc" ? "20601234561" : "71234568"}
                    className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-xl text-slate-900 disabled:bg-slate-100 disabled:text-slate-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="user-company" className="text-xs font-bold text-slate-700 block mb-1">
                    Razón Social / Nombre Negocio
                  </label>
                  <input
                    id="user-company"
                    type="text"
                    maxLength={140}
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="Ej. Restobar El Mirador SAC"
                    className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-xl text-slate-900"
                  />
                </div>

                <div>
                  <label htmlFor="user-district" className="text-xs font-bold text-slate-700 block mb-1">
                    Distrito Habitual
                  </label>
                  <input
                    id="user-district"
                    type="text"
                    maxLength={80}
                    value={defaultDistrict}
                    onChange={(e) => setDefaultDistrict(e.target.value)}
                    placeholder="Ej. Huancayo Centro"
                    className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-xl text-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="user-address" className="text-xs font-bold text-slate-700 block mb-1">
                    Dirección Habitual de Entrega
                  </label>
                  <input
                    id="user-address"
                    type="text"
                    maxLength={180}
                    value={defaultAddress}
                    onChange={(e) => setDefaultAddress(e.target.value)}
                    placeholder="Ej. Av. Giráldez 480"
                    className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-xl text-slate-900"
                  />
                </div>

                <div>
                  <label htmlFor="user-business-type" className="text-xs font-bold text-slate-700 block mb-1">
                    Giro de Negocio
                  </label>
                  <input
                    id="user-business-type"
                    type="text"
                    maxLength={80}
                    value={businessType}
                    onChange={(e) => setBusinessType(e.target.value)}
                    placeholder="Ej. Bodega / Restobar / Hotel"
                    className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-xl text-slate-900"
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-amber-200/70 flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={creditEnabled}
                    onChange={(e) => setCreditEnabled(e.target.checked)}
                    className="w-4 h-4 accent-blue-600 cursor-pointer"
                  />
                  <span>Aprobar Crédito Comercial 30 días</span>
                </label>

                {creditEnabled && (
                  <div className="flex items-center gap-2">
                    <label htmlFor="user-credit-limit" className="text-xs font-bold text-slate-700">
                      Tope (S/):
                    </label>
                    <input
                      id="user-credit-limit"
                      type="number"
                      min={0}
                      step="0.01"
                      value={creditLimit}
                      onChange={(e) => setCreditLimit(e.target.value)}
                      className="w-28 px-2.5 py-1 text-xs font-mono bg-white border border-slate-300 rounded-lg text-slate-900"
                    />
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Estado Activo */}
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
            <div>
              <span className="text-xs font-bold text-slate-800 block">
                Cuenta Activa
              </span>
              <span className="text-[11px] text-slate-500">
                {isSelf
                  ? "No puedes desactivar tu propia cuenta mientras estás conectado."
                  : "Si se desactiva, el usuario perderá el acceso inmediato a la plataforma."}
              </span>
            </div>
            <input
              type="checkbox"
              checked={isSelf ? true : isActive}
              disabled={isSelf}
              onChange={(e) => setIsActive(e.target.checked)}
              aria-label="Cuenta activa"
              className="w-4 h-4 accent-amber-600 rounded cursor-pointer disabled:cursor-not-allowed"
            />
          </div>

          {/* Footer Buttons */}
          <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="px-4 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-bold transition-colors disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-2 shadow-sm transition-colors disabled:opacity-50"
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Guardando...</span>
                </>
              ) : (
                <span>{isEdit ? "Guardar Cambios" : "Crear Usuario"}</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
