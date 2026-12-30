"use client";

import { useState, useEffect, useRef } from "react";
import {
  Flame,
  Lock,
  Mail,
  X,
  CheckCircle2,
  AlertCircle,
  Loader2,
  User,
  Phone,
  Building2,
  MapPin,
  FileText,
  KeyRound,
  RefreshCw,
  Clock,
  ArrowLeft,
} from "lucide-react";
import {
  signInWithCredentials,
  registerB2BClient,
  verifySignupOtp,
  resendSignupOtp,
  ROLE_LABELS,
} from "@/lib/services/auth-service";
import {
  sanitizeInternalRedirectPath,
  isRouteAllowedForRole,
} from "@/lib/auth-routes";

type AuthModalView = "login" | "register" | "otp" | "verified";

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  redirectedFrom?: string | null;
  initialError?: string | null;
  initialMode?: "login" | "register";
}

const RESEND_COOLDOWN_SECONDS = 60;

export function AuthModal({
  isOpen,
  onClose,
  redirectedFrom = null,
  initialError = null,
  initialMode = "login",
}: AuthModalProps) {
  const [view, setView] = useState<AuthModalView>(initialMode);

  // Login state
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showUnconfirmedAction, setShowUnconfirmedAction] = useState(false);

  // Register B2B state
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regConfirmPassword, setRegConfirmPassword] = useState("");
  const [regFullName, setRegFullName] = useState("");
  const [regPhone, setRegPhone] = useState("");
  const [regDocType, setRegDocType] = useState<"ruc" | "dni">("ruc");
  const [regDocNumber, setRegDocNumber] = useState("");
  const [regCompanyName, setRegCompanyName] = useState("");
  const [regBusinessType, setRegBusinessType] = useState("");
  const [regAddress, setRegAddress] = useState("");
  const [regDistrict, setRegDistrict] = useState("");

  // OTP state
  const [otpEmail, setOtpEmail] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [resendCooldown, setResendCooldown] = useState(0);
  const [isResending, setIsResending] = useState(false);
  const [verifiedCanOrder, setVerifiedCanOrder] = useState(false);

  // Shared UI state
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sessionVersionRef = useRef(0);
  const onCloseRef = useRef(onClose);
  const otpInputRef = useRef<HTMLInputElement | null>(null);
  const isBusy = isLoading || isResending;
  const isCooldownActive = resendCooldown > 0;

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    sessionVersionRef.current += 1;

    if (!isOpen) {
      if (redirectTimerRef.current) {
        clearTimeout(redirectTimerRef.current);
        redirectTimerRef.current = null;
      }
      setView(initialMode);
      setPassword("");
      setRegPassword("");
      setRegConfirmPassword("");
      setOtpCode("");
      setShowUnconfirmedAction(false);
      setErrorMessage(null);
      setSuccessMessage(null);
      setIsLoading(false);
      setIsResending(false);
      setResendCooldown(0);
      return;
    }

    setView(initialMode);
    if (initialError) {
      setErrorMessage(initialError);
    }
  }, [isOpen, initialError, initialMode]);

  useEffect(() => {
    if (!isOpen || !isCooldownActive) return;

    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);

    return () => clearInterval(timer);
  }, [isOpen, isCooldownActive]);

  useEffect(() => {
    if (isOpen && view === "otp") {
      otpInputRef.current?.focus();
    }
  }, [isOpen, view]);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isBusy) {
        onCloseRef.current();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, isBusy]);

  useEffect(() => {
    return () => {
      sessionVersionRef.current += 1;
      if (redirectTimerRef.current) {
        clearTimeout(redirectTimerRef.current);
        redirectTimerRef.current = null;
      }
    };
  }, []);

  if (!isOpen) return null;

  const switchTab = (target: "login" | "register") => {
    if (isBusy) return;
    sessionVersionRef.current += 1;
    setView(target);
    setErrorMessage(null);
    setSuccessMessage(null);
    setShowUnconfirmedAction(false);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isBusy) return;

    const opVersion = sessionVersionRef.current;
    setIsLoading(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    setShowUnconfirmedAction(false);

    const result = await signInWithCredentials(email, password);

    if (sessionVersionRef.current !== opVersion) return;

    if (!result.success) {
      setIsLoading(false);
      setErrorMessage(
        result.error || "No se pudo iniciar sesión. Intenta nuevamente."
      );
      if (result.errorCode === "email_not_confirmed") {
        setShowUnconfirmedAction(true);
      }
      return;
    }

    const actualRole = result.role || "customer";
    const roleTitle = ROLE_LABELS[actualRole] || "Usuario";
    const safeRequestedRoute = sanitizeInternalRedirectPath(redirectedFrom);
    const destination =
      safeRequestedRoute && isRouteAllowedForRole(safeRequestedRoute, actualRole)
        ? safeRequestedRoute
        : result.redirectUrl || "/";

    setSuccessMessage(`Sesión verificada como ${roleTitle}. Redirigiendo...`);

    if (redirectTimerRef.current) {
      clearTimeout(redirectTimerRef.current);
    }

    redirectTimerRef.current = setTimeout(() => {
      redirectTimerRef.current = null;
      if (sessionVersionRef.current !== opVersion) return;
      setIsLoading(false);
      onClose();
      if (destination && destination !== "/") {
        window.location.href = destination;
      } else {
        window.location.reload();
      }
    }, 600);
  };

  const handleGoToOtpFromLogin = async () => {
    if (isBusy) return;
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) return;

    sessionVersionRef.current += 1;
    const opVersion = sessionVersionRef.current;

    setOtpEmail(cleanEmail);
    setOtpCode("");
    setErrorMessage(null);
    setSuccessMessage(null);
    setShowUnconfirmedAction(false);
    setView("otp");

    setIsResending(true);
    const resendResult = await resendSignupOtp(cleanEmail);
    if (sessionVersionRef.current !== opVersion) return;
    setIsResending(false);

    if (resendResult.success) {
      setResendCooldown(RESEND_COOLDOWN_SECONDS);
      setSuccessMessage("Te reenviamos un nuevo código de 6 dígitos a tu correo.");
    } else if (resendResult.error) {
      setErrorMessage(resendResult.error);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isBusy) return;

    setErrorMessage(null);
    setSuccessMessage(null);

    if (regPassword !== regConfirmPassword) {
      setErrorMessage("Las contraseñas no coinciden.");
      return;
    }

    const opVersion = sessionVersionRef.current;
    setIsLoading(true);

    const result = await registerB2BClient({
      email: regEmail,
      password: regPassword,
      fullName: regFullName,
      phone: regPhone,
      documentType: regDocType,
      documentNumber: regDocNumber,
      companyName: regCompanyName,
      businessType: regBusinessType,
      defaultAddress: regAddress,
      defaultDistrict: regDistrict,
    });

    if (sessionVersionRef.current !== opVersion) return;
    setIsLoading(false);

    if (!result.success) {
      setErrorMessage(
        result.error || "No se pudo completar el registro. Intenta nuevamente."
      );
      return;
    }

    const targetEmail = result.email || regEmail.trim().toLowerCase();
    setOtpEmail(targetEmail);
    setOtpCode("");
    setRegPassword("");
    setRegConfirmPassword("");

    if (result.requiresEmailConfirmation) {
      setResendCooldown(RESEND_COOLDOWN_SECONDS);
      setView("otp");
      setSuccessMessage(
        "Si este correo es elegible, enviamos un código de 6 dígitos. Ingrésalo para confirmar tu cuenta."
      );
    } else {
      setVerifiedCanOrder(false);
      setView("verified");
    }
  };

  const handleOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isBusy) return;

    const opVersion = sessionVersionRef.current;
    setIsLoading(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    const result = await verifySignupOtp(otpEmail, otpCode);

    if (sessionVersionRef.current !== opVersion) return;
    setIsLoading(false);

    if (!result.success) {
      setErrorMessage(
        result.error || "No se pudo verificar el código. Intenta nuevamente."
      );
      return;
    }

    setVerifiedCanOrder(result.canOrder === true);
    setView("verified");
  };

  const handleResendOtp = async () => {
    if (isBusy || resendCooldown > 0 || !otpEmail) return;

    const opVersion = sessionVersionRef.current;
    setIsResending(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    const result = await resendSignupOtp(otpEmail);

    if (sessionVersionRef.current !== opVersion) return;
    setIsResending(false);

    if (!result.success) {
      setErrorMessage(result.error || "No se pudo reenviar el código.");
      return;
    }

    setResendCooldown(RESEND_COOLDOWN_SECONDS);
    setSuccessMessage("Hemos reenviado un nuevo código de 6 dígitos a tu correo.");
  };

  const handleFinishVerification = () => {
    onClose();
    window.location.reload();
  };

  const modalTitle =
    view === "register"
      ? "Solicitar Cuenta B2B"
      : view === "otp"
        ? "Verificar Correo Electrónico"
        : view === "verified"
          ? "Correo Verificado"
          : "Iniciar Sesión";

  const modalSubtitle =
    view === "register"
      ? "Registra tu negocio para acceder a precios mayoristas y facturación"
      : view === "otp"
        ? "Ingresa el código de 6 dígitos enviado a tu bandeja"
        : view === "verified"
          ? "Tu cuenta StarWaska ha sido confirmada correctamente"
          : "Acceso seguro a la plataforma StarWaska";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm"
    >
      <div
        className={`bg-white rounded-2xl shadow-2xl border border-slate-200 w-full ${
          view === "register" ? "max-w-lg" : "max-w-md"
        } overflow-hidden flex flex-col max-h-[92vh] transition-all`}
      >
        {/* Modal Header - B2B Light UI */}
        <div className="bg-slate-50 text-slate-900 p-5 flex items-center justify-between border-b border-slate-200">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-600 flex items-center justify-center shadow-sm flex-shrink-0">
              <Flame className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3
                id="auth-modal-title"
                className="font-black text-base text-slate-900 tracking-tight"
              >
                {modalTitle}
              </h3>
              <p className="text-xs text-slate-500 font-medium">
                {modalSubtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isBusy}
            aria-label="Cerrar modal de autenticación"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 transition-colors disabled:opacity-40"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Selector de pestañas (solo en login / register) */}
        {(view === "login" || view === "register") && (
          <div className="px-6 pt-4 bg-white border-b border-slate-100">
            <div
              role="tablist"
              aria-label="Modo de acceso"
              className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl"
            >
              <button
                type="button"
                role="tab"
                aria-selected={view === "login"}
                onClick={() => switchTab("login")}
                disabled={isBusy}
                className={`py-2 text-xs font-bold rounded-lg transition-all ${
                  view === "login"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Iniciar Sesión
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={view === "register"}
                onClick={() => switchTab("register")}
                disabled={isBusy}
                className={`py-2 text-xs font-bold rounded-lg transition-all ${
                  view === "register"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Solicitar Cuenta B2B
              </button>
            </div>
          </div>
        )}

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto">
          {/* VISTA 1: LOGIN */}
          {view === "login" && (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="auth-modal-email"
                  className="text-xs font-bold text-slate-700 block mb-1"
                >
                  Correo Electrónico
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    id="auth-modal-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setErrorMessage(null);
                      setShowUnconfirmedAction(false);
                    }}
                    placeholder="correo@empresa.pe"
                    className="w-full pl-9 pr-3 py-2.5 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 font-medium text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="auth-modal-password"
                  className="text-xs font-bold text-slate-700 block mb-1"
                >
                  Contraseña
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    id="auth-modal-password"
                    type="password"
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setErrorMessage(null);
                    }}
                    placeholder="••••••••"
                    className="w-full pl-9 pr-3 py-2.5 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 font-medium text-slate-900"
                  />
                </div>
              </div>

              {errorMessage && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold space-y-2"
                >
                  <div className="flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 flex-shrink-0 text-red-600" />
                    <span>{errorMessage}</span>
                  </div>
                  {showUnconfirmedAction && (
                    <button
                      type="button"
                      onClick={handleGoToOtpFromLogin}
                      className="w-full py-2 px-3 rounded-lg bg-white border border-red-300 text-red-800 hover:bg-red-100/60 text-xs font-bold transition-colors flex items-center justify-center gap-1.5"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      <span>Ingresar o reenviar código OTP</span>
                    </button>
                  )}
                </div>
              )}

              {successMessage && (
                <div
                  role="status"
                  className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4 flex-shrink-0 text-emerald-600" />
                  <span>{successMessage}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-black text-sm shadow-sm transition-all flex items-center justify-center gap-2 active:scale-[0.99] disabled:opacity-50"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 text-white animate-spin" />
                    <span>Verificando credenciales...</span>
                  </>
                ) : (
                  <span>Ingresar al Sistema</span>
                )}
              </button>

              <p className="text-center text-xs text-slate-500 pt-1">
                ¿Eres bodega, minimarket o restaurante?{" "}
                <button
                  type="button"
                  onClick={() => switchTab("register")}
                  className="font-bold text-amber-700 hover:text-amber-800 underline underline-offset-2"
                >
                  Solicita tu cuenta B2B
                </button>
              </p>
            </form>
          )}

          {/* VISTA 2: REGISTRO B2B */}
          {view === "register" && (
            <form onSubmit={handleRegisterSubmit} className="space-y-4">
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-medium leading-relaxed">
                Te enviaremos un <strong>código de 6 dígitos</strong> a tu correo para validar tu identidad. Luego nuestro equipo comercial habilitará tu cuenta para realizar pedidos y emitir comprobantes.
              </div>

              {/* Datos de acceso */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="reg-email"
                    className="text-xs font-bold text-slate-700 block mb-1"
                  >
                    Correo Electrónico *
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      id="reg-email"
                      type="email"
                      autoComplete="email"
                      required
                      value={regEmail}
                      onChange={(e) => {
                        setRegEmail(e.target.value);
                        setErrorMessage(null);
                      }}
                      placeholder="compras@tunegocio.pe"
                      className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 text-slate-900"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="reg-password"
                    className="text-xs font-bold text-slate-700 block mb-1"
                  >
                    Contraseña (mín. 8) *
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      id="reg-password"
                      type="password"
                      autoComplete="new-password"
                      required
                      minLength={8}
                      value={regPassword}
                      onChange={(e) => {
                        setRegPassword(e.target.value);
                        setErrorMessage(null);
                      }}
                      placeholder="••••••••"
                      className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 text-slate-900"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="reg-confirm-password"
                    className="text-xs font-bold text-slate-700 block mb-1"
                  >
                    Confirmar Contraseña *
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      id="reg-confirm-password"
                      type="password"
                      autoComplete="new-password"
                      required
                      minLength={8}
                      value={regConfirmPassword}
                      onChange={(e) => {
                        setRegConfirmPassword(e.target.value);
                        setErrorMessage(null);
                      }}
                      placeholder="••••••••"
                      className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 text-slate-900"
                    />
                  </div>
                </div>
              </div>

              {/* Contacto */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t border-slate-100">
                <div>
                  <label
                    htmlFor="reg-fullname"
                    className="text-xs font-bold text-slate-700 block mb-1"
                  >
                    Nombre Completo *
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      id="reg-fullname"
                      type="text"
                      required
                      value={regFullName}
                      onChange={(e) => setRegFullName(e.target.value)}
                      placeholder="Ej. María Mendoza"
                      className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 text-slate-900"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="reg-phone"
                    className="text-xs font-bold text-slate-700 block mb-1"
                  >
                    Teléfono / WhatsApp *
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      id="reg-phone"
                      type="tel"
                      required
                      value={regPhone}
                      onChange={(e) => setRegPhone(e.target.value)}
                      placeholder="987 654 321"
                      className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 text-slate-900"
                    />
                  </div>
                </div>
              </div>

              {/* Datos fiscales */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1 border-t border-slate-100">
                <div>
                  <label
                    htmlFor="reg-doctype"
                    className="text-xs font-bold text-slate-700 block mb-1"
                  >
                    Documento *
                  </label>
                  <select
                    id="reg-doctype"
                    value={regDocType}
                    onChange={(e) => {
                      setRegDocType(e.target.value as "ruc" | "dni");
                      setRegDocNumber("");
                      setErrorMessage(null);
                    }}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 text-slate-900 font-semibold"
                  >
                    <option value="ruc">RUC (Factura)</option>
                    <option value="dni">DNI (Boleta)</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor="reg-docnumber"
                    className="text-xs font-bold text-slate-700 block mb-1"
                  >
                    Número de {regDocType.toUpperCase()} *
                  </label>
                  <div className="relative">
                    <FileText className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      id="reg-docnumber"
                      type="text"
                      inputMode="numeric"
                      required
                      maxLength={regDocType === "ruc" ? 11 : 8}
                      value={regDocNumber}
                      onChange={(e) =>
                        setRegDocNumber(e.target.value.replace(/\D/g, ""))
                      }
                      placeholder={
                        regDocType === "ruc" ? "20XXXXXXXXX (11 dígitos)" : "XXXXXXXX (8 dígitos)"
                      }
                      className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 text-slate-900 font-mono"
                    />
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor="reg-company"
                    className="text-xs font-bold text-slate-700 block mb-1"
                  >
                    Razón Social / Nombre del Negocio{" "}
                    {regDocType === "ruc" ? "*" : "(Opcional)"}
                  </label>
                  <div className="relative">
                    <Building2 className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      id="reg-company"
                      type="text"
                      required={regDocType === "ruc"}
                      value={regCompanyName}
                      onChange={(e) => setRegCompanyName(e.target.value)}
                      placeholder="Ej. Bodega San Carlos E.I.R.L."
                      className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 text-slate-900"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="reg-businesstype"
                    className="text-xs font-bold text-slate-700 block mb-1"
                  >
                    Giro
                  </label>
                  <input
                    id="reg-businesstype"
                    type="text"
                    value={regBusinessType}
                    onChange={(e) => setRegBusinessType(e.target.value)}
                    placeholder="Bodega / Bar"
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 text-slate-900"
                  />
                </div>
              </div>

              {/* Dirección habitual */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1 border-t border-slate-100">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="reg-address"
                    className="text-xs font-bold text-slate-700 block mb-1"
                  >
                    Dirección de Entrega *
                  </label>
                  <div className="relative">
                    <MapPin className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      id="reg-address"
                      type="text"
                      required
                      value={regAddress}
                      onChange={(e) => setRegAddress(e.target.value)}
                      placeholder="Av. Giráldez 480"
                      className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 text-slate-900"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="reg-district"
                    className="text-xs font-bold text-slate-700 block mb-1"
                  >
                    Distrito / Zona *
                  </label>
                  <input
                    id="reg-district"
                    type="text"
                    required
                    value={regDistrict}
                    onChange={(e) => setRegDistrict(e.target.value)}
                    placeholder="Ej. Zona Centro"
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 text-slate-900"
                  />
                </div>
              </div>

              {errorMessage && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold flex items-center gap-2"
                >
                  <AlertCircle className="w-4 h-4 flex-shrink-0 text-red-600" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-black text-sm shadow-sm transition-all flex items-center justify-center gap-2 active:scale-[0.99] disabled:opacity-50"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 text-white animate-spin" />
                    <span>Creando cuenta y enviando código...</span>
                  </>
                ) : (
                  <span>Crear Cuenta y Enviar Código OTP</span>
                )}
              </button>
            </form>
          )}

          {/* VISTA 3: VERIFICACIÓN OTP 6 DÍGITOS */}
          {view === "otp" && (
            <form onSubmit={handleOtpSubmit} className="space-y-4">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-center space-y-1">
                <p className="text-xs font-medium text-slate-600">
                  Enviamos un código de 6 dígitos a:
                </p>
                <p className="text-sm font-black text-slate-900 break-all">
                  {otpEmail}
                </p>
              </div>

              <div>
                <label
                  htmlFor="auth-otp-code"
                  className="text-xs font-bold text-slate-700 block mb-1.5 text-center"
                >
                  Código de Verificación (6 dígitos)
                </label>
                <input
                  ref={otpInputRef}
                  id="auth-otp-code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  required
                  maxLength={6}
                  value={otpCode}
                  onChange={(e) => {
                    setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6));
                    setErrorMessage(null);
                  }}
                  placeholder="000000"
                  className="w-full py-3.5 px-4 text-center text-2xl font-black font-mono tracking-[0.45em] bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/25 focus:border-amber-500 text-slate-900"
                />
              </div>

              {errorMessage && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold flex items-center gap-2"
                >
                  <AlertCircle className="w-4 h-4 flex-shrink-0 text-red-600" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {successMessage && (
                <div
                  role="status"
                  className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4 flex-shrink-0 text-emerald-600" />
                  <span>{successMessage}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isLoading || otpCode.length !== 6}
                className="w-full py-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-black text-sm shadow-sm transition-all flex items-center justify-center gap-2 active:scale-[0.99] disabled:opacity-50"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 text-white animate-spin" />
                    <span>Verificando código...</span>
                  </>
                ) : (
                  <span>Verificar Correo</span>
                )}
              </button>

              <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                <button
                  type="button"
                  onClick={() => switchTab("login")}
                  disabled={isBusy}
                  className="text-slate-600 hover:text-slate-900 font-semibold flex items-center gap-1 disabled:opacity-50"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Volver al login</span>
                </button>

                <button
                  type="button"
                  onClick={handleResendOtp}
                  disabled={isBusy || resendCooldown > 0}
                  className="text-amber-700 hover:text-amber-800 font-bold flex items-center gap-1 disabled:opacity-50"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${isResending ? "animate-spin" : ""}`}
                  />
                  <span>
                    {resendCooldown > 0
                      ? `Reenviar en ${resendCooldown}s`
                      : "Reenviar código"}
                  </span>
                </button>
              </div>
            </form>
          )}

          {/* VISTA 4: CONFIRMACIÓN FINAL POST-VERIFICACIÓN */}
          {view === "verified" && (
            <div className="space-y-4 text-center py-2">
              <div
                className={`w-14 h-14 mx-auto rounded-2xl flex items-center justify-center ${
                  verifiedCanOrder
                    ? "bg-emerald-50 border border-emerald-200 text-emerald-600"
                    : "bg-amber-50 border border-amber-200 text-amber-600"
                }`}
              >
                {verifiedCanOrder ? (
                  <CheckCircle2 className="w-7 h-7" />
                ) : (
                  <Clock className="w-7 h-7" />
                )}
              </div>

              <div className="space-y-1.5">
                <h4 className="text-base font-black text-slate-900">
                  {verifiedCanOrder
                    ? "¡Tu cuenta B2B ya está activa!"
                    : "¡Correo verificado correctamente!"}
                </h4>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {verifiedCanOrder
                    ? "Tu correo fue confirmado y ya puedes realizar pedidos mayoristas con boleta o factura electrónica."
                    : "Tu solicitud de cliente B2B fue registrada. Nuestro equipo comercial revisará tus datos fiscales y habilitará tu cuenta para realizar pedidos a la brevedad."}
                </p>
              </div>

              {!verifiedCanOrder && (
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-left text-xs text-slate-600 space-y-1">
                  <p className="font-bold text-slate-800">¿Qué sigue?</p>
                  <p>
                    1. Ya puedes navegar el catálogo y consultar precios con tu sesión iniciada.
                  </p>
                  <p>
                    2. En cuanto un administrador marque tu cuenta como{" "}
                    <strong>Habilitada para pedir</strong>, podrás confirmar pedidos al instante.
                  </p>
                </div>
              )}

              <button
                type="button"
                onClick={handleFinishVerification}
                className="w-full py-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-black text-sm shadow-sm transition-all"
              >
                {verifiedCanOrder ? "Ir al Catálogo" : "Entendido, volver al catálogo"}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
