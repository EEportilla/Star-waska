"use client";

import { useState, useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import { CartItem, DeliveryZone, PaymentMethod, Profile } from "@/types";
import { formatCurrency } from "@/lib/utils";
import { calculateCartTotals } from "@/lib/pricing";
import { DEFAULT_DELIVERY_ZONES } from "@/lib/services/settings-service";

const LocationPickerMap = dynamic(() => import("@/components/maps/LocationPickerMap"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-52 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-center text-xs text-slate-500">
      Cargando mapa de entrega...
    </div>
  ),
});
import { 
  X, 
  MapPin, 
  Phone, 
  User, 
  Coins, 
  Smartphone, 
  CreditCard, 
  Truck, 
  Navigation, 
  CheckCircle2,
  Building2,
  ReceiptText,
  Clock,
  Landmark,
  AlertCircle,
  Loader2
} from "lucide-react";

interface CheckoutModalProps {
  isOpen: boolean;
  items: CartItem[];
  deliveryFee: number;
  deliveryZones?: DeliveryZone[];
  freeDeliveryMinAmount?: number;
  currentProfile?: Profile | null;
  requireClientApproval?: boolean;
  onOpenAuth?: () => void;
  isSubmitting?: boolean;
  submitError?: string | null;
  onClose: () => void;
  onConfirmOrder: (data: {
    recipientName: string;
    recipientPhone: string;
    deliveryAddress: string;
    district: string;
    deliveryNotes: string;
    latitude: number;
    longitude: number;
    paymentMethod: PaymentMethod;
    amountToPayWith?: number;
    isCorporate?: boolean;
    companyRuc?: string;
    companyName?: string;
  }) => void | Promise<void>;
}

export function CheckoutModal({
  isOpen,
  items,
  deliveryFee,
  deliveryZones = DEFAULT_DELIVERY_ZONES,
  freeDeliveryMinAmount = 0,
  currentProfile = null,
  requireClientApproval = true,
  onOpenAuth,
  isSubmitting = false,
  submitError = null,
  onClose,
  onConfirmOrder,
}: CheckoutModalProps) {
  const activeZones = deliveryZones.length > 0 ? deliveryZones : DEFAULT_DELIVERY_ZONES;

  const [recipientName, setRecipientName] = useState("");
  const [recipientPhone, setRecipientPhone] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [district, setDistrict] = useState(activeZones[0]?.name || "Zona Centro");
  const [deliveryNotes, setDeliveryNotes] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash");
  const [amountToPayWith, setAmountToPayWith] = useState<string>("");
  const [validationError, setValidationError] = useState<string | null>(null);
  
  // B2B Corporate Fields
  const [isCorporate, setIsCorporate] = useState(false);
  const [companyRuc, setCompanyRuc] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [businessCategory, setBusinessCategory] = useState("Licorería / Bar");

  const [coords, setCoords] = useState<{ lat: number; lng: number }>({
    lat: activeZones[0]?.center_lat ?? -12.0683,
    lng: activeZones[0]?.center_lng ?? -75.2104,
  });
  const [gpsActive, setGpsActive] = useState(false);
  const [showMapPicker, setShowMapPicker] = useState(false);
  const prefilledProfileKeyRef = useRef<string | null>(null);

  const selectedZone = activeZones.find((z) => z.name === district) || activeZones[0];
  const baseZoneFee = selectedZone ? selectedZone.fee : deliveryFee;
  const { subtotal: previewSubtotal } = calculateCartTotals(items, baseZoneFee);
  const qualifiesFreeDelivery =
    freeDeliveryMinAmount > 0 && previewSubtotal >= freeDeliveryMinAmount;
  const activeDeliveryFee = qualifiesFreeDelivery ? 0 : baseZoneFee;
  const { subtotal, total } = calculateCartTotals(items, activeDeliveryFee);

  const needsLoginToOrder = requireClientApproval && !currentProfile;
  const pendingCommercialApproval =
    requireClientApproval &&
    currentProfile?.role === "customer" &&
    currentProfile.can_order !== true;
  const hasApprovedCredit =
    Boolean(currentProfile?.credit_enabled) && Number(currentProfile?.credit_limit || 0) > 0;
  const creditLimit = Number(currentProfile?.credit_limit || 0);
  const creditCoversTotal = hasApprovedCredit && total <= creditLimit;

  // Pre-llenar ficha comercial/entrega del cliente autenticado al abrir el modal o al cambiar de cuenta
  useEffect(() => {
    if (!isOpen) {
      prefilledProfileKeyRef.current = null;
      return;
    }

    const profileKey = currentProfile
      ? `${currentProfile.id}:${currentProfile.updated_at || ""}`
      : "guest";
    if (prefilledProfileKeyRef.current === profileKey) return;
    prefilledProfileKeyRef.current = profileKey;

    if (!currentProfile) {
      setRecipientName("");
      setRecipientPhone("");
      setDeliveryAddress("");
      setIsCorporate(false);
      setCompanyRuc("");
      setCompanyName("");
      setBusinessCategory("Licorería / Bar");
      return;
    }

    setRecipientName(currentProfile.full_name || "");
    setRecipientPhone(currentProfile.phone || "");
    setDeliveryAddress(currentProfile.default_address || "");

    if (currentProfile.default_district) {
      const matchedZone = activeZones.find(
        (z) => z.name.trim().toLowerCase() === currentProfile.default_district!.trim().toLowerCase()
      );
      if (matchedZone) {
        setDistrict(matchedZone.name);
      }
    }

    if (currentProfile.document_type === "ruc" && currentProfile.document_number) {
      setIsCorporate(true);
      setCompanyRuc(currentProfile.document_number);
      setCompanyName(currentProfile.company_name || "");
      setBusinessCategory(currentProfile.business_type || "Licorería / Bar");
    } else {
      setIsCorporate(false);
      setCompanyRuc("");
      setCompanyName("");
      setBusinessCategory("Licorería / Bar");
    }
  }, [isOpen, currentProfile, activeZones]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  useEffect(() => {
    if (paymentMethod === "credit_30_days" && !creditCoversTotal) {
      setPaymentMethod("cash");
    }
  }, [paymentMethod, creditCoversTotal]);

  useEffect(() => {
    if (activeZones.length > 0 && !activeZones.some((z) => z.name === district)) {
      setDistrict(activeZones[0].name);
    }
  }, [activeZones, district]);

  useEffect(() => {
    if (!gpsActive && selectedZone) {
      setCoords({ lat: selectedZone.center_lat, lng: selectedZone.center_lng });
    }
  }, [gpsActive, selectedZone]);

  useEffect(() => {
    if (isOpen) {
      setValidationError(null);
      setAmountToPayWith((prev) => {
        const parsed = parseFloat(prev);
        if (!prev || Number.isNaN(parsed) || parsed < total) {
          return total.toFixed(2);
        }
        return prev;
      });
    }
  }, [isOpen, total]);

  if (!isOpen) return null;

  const numericPayWith = parseFloat(amountToPayWith) || 0;
  const estimatedChange = Math.max(0, numericPayWith - total);
  const activeError = submitError || validationError;

  const handleDetectGPS = () => {
    setGpsActive(true);
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setCoords({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
          });
        },
        () => {
          if (selectedZone) {
            setCoords({ lat: selectedZone.center_lat, lng: selectedZone.center_lng });
          }
        }
      );
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    setValidationError(null);

    if (needsLoginToOrder) {
      setValidationError("Debes iniciar sesión con tu cuenta B2B para realizar pedidos.");
      return;
    }

    if (pendingCommercialApproval) {
      setValidationError(
        "Tu cuenta B2B aún está pendiente de aprobación comercial por un administrador."
      );
      return;
    }

    if (paymentMethod === "credit_30_days" && !creditCoversTotal) {
      setValidationError(
        `Tu línea de crédito aprobada (${formatCurrency(creditLimit)}) no cubre este pedido.`
      );
      return;
    }

    if (!recipientName.trim() || !recipientPhone.trim() || !deliveryAddress.trim()) {
      setValidationError("Completa el nombre, teléfono y dirección de entrega.");
      return;
    }

    if (isCorporate) {
      if (!/^[0-9]{11}$/.test(companyRuc.trim())) {
        setValidationError("El RUC corporativo debe tener exactamente 11 dígitos numéricos.");
        return;
      }
      if (!companyName.trim()) {
        setValidationError("Ingresa la Razón Social para emitir factura B2B.");
        return;
      }
    }

    if (selectedZone && selectedZone.min_order_amount > 0 && subtotal < selectedZone.min_order_amount) {
      setValidationError(
        `El monto mínimo de compra para ${selectedZone.name} es ${formatCurrency(selectedZone.min_order_amount)}.`
      );
      return;
    }

    if (paymentMethod === "cash" && numericPayWith < total) {
      setValidationError(`El monto en efectivo debe ser al menos ${formatCurrency(total)}.`);
      return;
    }

    onConfirmOrder({
      recipientName: recipientName.trim(),
      recipientPhone: recipientPhone.trim(),
      deliveryAddress: deliveryAddress.trim(),
      district,
      deliveryNotes: deliveryNotes.trim(),
      latitude: coords.lat,
      longitude: coords.lng,
      paymentMethod,
      amountToPayWith: paymentMethod === "cash" ? numericPayWith : total,
      isCorporate,
      companyRuc: isCorporate ? companyRuc.trim() : undefined,
      companyName: isCorporate ? companyName.trim() : undefined,
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Finalizar Despacho y Facturación B2B"
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/60 backdrop-blur-sm select-none"
    >
      <div className="w-full max-w-2xl bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xl flex flex-col max-h-[92dvh]">
        {/* Header */}
        <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-primary text-emerald-400 flex items-center justify-center">
              <Truck className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">Finalizar Despacho & Facturación B2B</h2>
              <p className="text-[11px] text-slate-500">
                Consigna tus datos comerciales y dirección para despacho mayorista o minorista.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar modal de checkout"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-5 overflow-y-auto">
          {/* Puerta de aprobación comercial B2B */}
          {needsLoginToOrder && (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 text-amber-900">
                <AlertCircle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                <div className="text-xs space-y-0.5">
                  <p className="font-black">Inicia sesión con tu cuenta B2B para confirmar pedidos</p>
                  <p className="text-amber-800">
                    Para emitir tu boleta/factura y habilitar despachos, accede o solicita tu cuenta comercial.
                  </p>
                </div>
              </div>
              {onOpenAuth && (
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="px-3.5 py-2 rounded-xl bg-primary hover:bg-primary-hover text-white text-xs font-black whitespace-nowrap shadow-sm transition-colors"
                >
                  Iniciar Sesión / Registrarme
                </button>
              )}
            </div>
          )}

          {pendingCommercialApproval && (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-2.5 text-amber-900">
              <Clock className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
              <div className="text-xs space-y-0.5">
                <p className="font-black">Tu cuenta B2B está en revisión comercial</p>
                <p className="text-amber-800">
                  Tu correo ya fue verificado. Apenas un administrador habilite tu cuenta para pedidos, podrás confirmar compras desde aquí.
                </p>
              </div>
            </div>
          )}

          {/* Corporate / Retail Toggle */}
          <div className="p-3 bg-zinc-50 border border-zinc-200 rounded-xl flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Building2 className="w-5 h-5 text-zinc-700" />
              <div>
                <p className="text-xs font-bold text-zinc-900">¿Eres Cliente Corporativo / Empresa B2B?</p>
                <p className="text-[11px] text-zinc-500">Emisión de Factura Electrónica y tarifas por fardo</p>
              </div>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={isCorporate}
                onChange={(e) => setIsCorporate(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-zinc-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-zinc-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
            </label>
          </div>

          {/* Section 1: Contact / Corporate Info */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-600 flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-zinc-700" />
              <span>1. Datos del Solicitante / Razón Social</span>
            </h3>

            {isCorporate && (
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-3 animate-in fade-in">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-700">RUC 20 (Empresa / Negocio) *</label>
                    <input
                      type="text"
                      required={isCorporate}
                      maxLength={11}
                      value={companyRuc}
                      onChange={(e) => setCompanyRuc(e.target.value)}
                      placeholder="20601234567"
                      className="w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs sm:text-sm text-slate-900 placeholder-slate-400 font-mono focus:outline-none focus:ring-2 focus:ring-zinc-900/20 focus:border-zinc-900"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-700">Razón Social *</label>
                    <input
                      type="text"
                      required={isCorporate}
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="Inversiones & Eventos del Perú S.A.C."
                      className="w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs sm:text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-zinc-900/20 focus:border-zinc-900"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">Giro de Negocio / Establecimiento</label>
                  <select
                    value={businessCategory}
                    onChange={(e) => setBusinessCategory(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-zinc-900/20 focus:border-zinc-900"
                  >
                    <option value="Licorería / Bar">Licorería / Bar / Restobar</option>
                    <option value="Discoteca / Club">Discoteca / Club Nocturno</option>
                    <option value="Bodega / Minimarket">Bodega / Minimarket Mayorista</option>
                    <option value="Eventos / Catering">Organizador de Eventos / Catering</option>
                    <option value="Hotel / Hospedaje">Hotel / Centro Turístico</option>
                  </select>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700">Persona de Contacto / Recepción *</label>
                <input
                  type="text"
                  required
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  placeholder="Ej: Carlos Mendoza"
                  className="w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs sm:text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-zinc-900/20 focus:border-zinc-900"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700">Teléfono / Celular de Contacto *</label>
                <div className="relative">
                  <Phone className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="tel"
                    required
                    value={recipientPhone}
                    onChange={(e) => setRecipientPhone(e.target.value)}
                    placeholder="964 123 456"
                    className="w-full pl-9 pr-3 py-1.5 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-zinc-900/20 focus:border-zinc-900 font-mono"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Section 2: Delivery Location & District */}
          <div className="space-y-3 pt-2 border-t border-slate-200">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-zinc-700" />
                <span>2. Dirección del Local / Despacho</span>
              </h3>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowMapPicker((prev) => !prev)}
                  className="text-[11px] font-bold text-zinc-800 hover:text-zinc-900 flex items-center gap-1 px-2.5 py-1 rounded bg-zinc-100 border border-zinc-200"
                >
                  <MapPin className="w-3 h-3" />
                  <span>{showMapPicker ? "Ocultar Mapa" : "Fijar en Mapa"}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDetectGPS}
                  className="text-[11px] font-bold text-blue-700 hover:text-blue-800 flex items-center gap-1 px-2.5 py-1 rounded bg-blue-50 border border-blue-200"
                >
                  <Navigation className="w-3 h-3" />
                  <span>{gpsActive ? "GPS Fijado" : "Detectar GPS"}</span>
                </button>
              </div>
            </div>

            {showMapPicker && (
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <LocationPickerMap
                  lat={coords.lat}
                  lng={coords.lng}
                  label="Punto de entrega"
                  heightClassName="h-52"
                  onChange={(next) => {
                    setGpsActive(true);
                    setCoords(next);
                  }}
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700">Distrito de Entrega *</label>
                <select
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-zinc-900/20 focus:border-zinc-900"
                >
                  {activeZones.map((z) => (
                    <option key={z.id} value={z.name}>
                      {z.name} (Flete: {formatCurrency(z.fee)} · ~{z.estimated_minutes} min)
                    </option>
                  ))}
                </select>
                {qualifiesFreeDelivery ? (
                  <p className="text-[11px] font-bold text-emerald-700">
                    ¡Envío GRATIS aplicado por compra desde {formatCurrency(freeDeliveryMinAmount)}!
                  </p>
                ) : selectedZone && selectedZone.min_order_amount > 0 ? (
                  <p className="text-[11px] text-slate-500">
                    Pedido mínimo para esta zona: <strong className="font-mono">{formatCurrency(selectedZone.min_order_amount)}</strong>
                  </p>
                ) : null}
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700">Dirección Exacta (Av. / Jr. / Nro) *</label>
                <input
                  type="text"
                  required
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  placeholder="Ej: Av. Giráldez 450, Almacén 2"
                  className="w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs sm:text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-zinc-900/20 focus:border-zinc-900"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700">Referencia de Entrega / Horario de Descarga</label>
              <input
                type="text"
                value={deliveryNotes}
                onChange={(e) => setDeliveryNotes(e.target.value)}
                placeholder="Ej: Entrada por rampa de carga, descargar antes de las 6:00 PM..."
                className="w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-zinc-900/20 focus:border-zinc-900"
              />
            </div>
          </div>

          {/* Section 3: Payment Method */}
          <div className="space-y-3 pt-2 border-t border-slate-200">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
              <Coins className="w-3.5 h-3.5 text-zinc-700" />
              <span>3. Modalidad y Términos de Pago</span>
            </h3>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <button
                type="button"
                onClick={() => setPaymentMethod("cash")}
                className={`p-2.5 rounded-xl border text-center flex flex-col items-center gap-1.5 transition-all ${
                  paymentMethod === "cash"
                    ? "bg-primary text-white border-primary font-bold shadow-sm"
                    : "bg-zinc-50 hover:bg-zinc-100 text-zinc-700 border-zinc-200"
                }`}
              >
                <Coins className="w-4 h-4" />
                <span className="text-xs font-bold">Contraentrega</span>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod("yape")}
                className={`p-2.5 rounded-xl border text-center flex flex-col items-center gap-1.5 transition-all ${
                  paymentMethod === "yape"
                    ? "bg-purple-600 text-white border-purple-600 font-bold shadow-sm"
                    : "bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200"
                }`}
              >
                <Smartphone className="w-4 h-4" />
                <span className="text-xs font-bold">Yape / Plin</span>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod("card")}
                className={`p-2.5 rounded-xl border text-center flex flex-col items-center gap-1.5 transition-all ${
                  paymentMethod === "card"
                    ? "bg-blue-600 text-white border-blue-600 font-bold shadow-sm"
                    : "bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200"
                }`}
              >
                <CreditCard className="w-4 h-4" />
                <span className="text-xs font-bold">POS Tarjeta</span>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod("bank_transfer")}
                className={`p-2.5 rounded-xl border text-center flex flex-col items-center gap-1.5 transition-all ${
                  paymentMethod === "bank_transfer"
                    ? "bg-emerald-600 text-white border-emerald-600 font-bold shadow-sm"
                    : "bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200"
                }`}
              >
                <Landmark className="w-4 h-4" />
                <span className="text-xs font-bold">Transf. BCP/BBVA</span>
              </button>
            </div>

            {hasApprovedCredit && (
              <button
                type="button"
                disabled={!creditCoversTotal}
                onClick={() => setPaymentMethod("credit_30_days")}
                className={`w-full p-3 rounded-xl border text-left flex items-center justify-between gap-3 transition-all disabled:opacity-55 disabled:cursor-not-allowed ${
                  paymentMethod === "credit_30_days"
                    ? "bg-slate-900 text-white border-slate-900 shadow-sm"
                    : "bg-slate-50 hover:bg-slate-100 text-slate-800 border-slate-200"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <ReceiptText
                    className={`w-4 h-4 ${
                      paymentMethod === "credit_30_days" ? "text-emerald-400" : "text-zinc-600"
                    }`}
                  />
                  <div>
                    <p className="text-xs font-black">Crédito Comercial 30 días</p>
                    <p
                      className={`text-[11px] ${
                        paymentMethod === "credit_30_days" ? "text-slate-300" : "text-slate-500"
                      }`}
                    >
                      {creditCoversTotal
                        ? `Disponible dentro de tu línea aprobada (${formatCurrency(creditLimit)})`
                        : `Tu línea aprobada (${formatCurrency(creditLimit)}) es menor al total del pedido`}
                    </p>
                  </div>
                </div>
                <span
                  className={`text-xs font-mono font-black ${
                    paymentMethod === "credit_30_days" ? "text-emerald-400" : "text-emerald-700"
                  }`}
                >
                  {formatCurrency(creditLimit)}
                </span>
              </button>
            )}

            {/* Bank Transfer Details */}
            {paymentMethod === "bank_transfer" && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl space-y-1.5 text-xs text-emerald-900">
                <p className="font-bold flex items-center gap-1.5">
                  <Landmark className="w-3.5 h-3.5 text-emerald-700" />
                  Cuentas Corrientes StarWaska S.A.C.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] font-mono">
                  <div className="bg-white p-2 rounded border border-emerald-200">
                    <p className="font-bold text-slate-900">BCP Soles:</p>
                    <p className="text-slate-700">355-98765432-0-11</p>
                    <p className="text-slate-500 text-[10px]">CCI: 00235500987654320114</p>
                  </div>
                  <div className="bg-white p-2 rounded border border-emerald-200">
                    <p className="font-bold text-slate-900">BBVA Continental:</p>
                    <p className="text-slate-700">0011-0245-0100098765</p>
                    <p className="text-slate-500 text-[10px]">CCI: 01124500010009876532</p>
                  </div>
                </div>
                <p className="text-[10px] text-emerald-800">
                  * Adjunte el comprobante por WhatsApp una vez confirmado el pedido para validación inmediata.
                </p>
              </div>
            )}

            {/* Cash change field */}
            {paymentMethod === "cash" && (
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <label className="text-xs font-bold text-slate-700">
                    ¿Con qué importe pagará? (Para cambio en efectivo):
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min={total}
                    value={amountToPayWith}
                    onChange={(e) => setAmountToPayWith(e.target.value)}
                    className="w-full sm:w-36 bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-right font-black text-slate-900 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900/20 focus:border-zinc-900"
                  />
                </div>
                <div className="flex justify-between text-xs font-bold text-slate-700 pt-1 border-t border-slate-200">
                  <span>Cambio / Vuelto estimado:</span>
                  <span className="text-emerald-700 font-mono text-sm font-black">
                    {formatCurrency(estimatedChange)}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Section 4: Final Summary */}
          <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-1.5 text-xs text-slate-600">
            <div className="flex justify-between">
              <span>Subtotal ({items.reduce((a, b) => a + b.quantity, 0)} ítems / paquetes):</span>
              <span className="font-semibold text-slate-900 font-mono">{formatCurrency(subtotal)}</span>
            </div>
            <div className="flex justify-between">
              <span>Flete de Despacho ({district}):</span>
              <span className="font-semibold text-slate-900 font-mono">{formatCurrency(activeDeliveryFee)}</span>
            </div>
            {isCorporate && (
              <div className="flex justify-between text-zinc-800 font-medium">
                <span>Comprobante Requerido:</span>
                <span className="font-bold">Factura Electrónica (RUC {companyRuc || "20..."})</span>
              </div>
            )}
            <div className="flex justify-between text-base font-black text-zinc-900 pt-2 border-t border-zinc-200">
              <span>TOTAL ORDEN:</span>
              <span className="text-xl text-emerald-700 font-mono">
                {formatCurrency(total)}
              </span>
            </div>
          </div>

          {activeError && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-600" />
              <span>{activeError}</span>
            </div>
          )}

          {/* Submit */}
          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="flex-1 py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-40 disabled:cursor-not-allowed text-slate-700 font-bold text-xs sm:text-sm transition-colors border border-slate-200"
            >
              Volver al Carrito
            </button>
            <button
              type="submit"
              disabled={isSubmitting || needsLoginToOrder || pendingCommercialApproval}
              className="flex-1 py-3 sm:py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm transition-all"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Registrando Pedido...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4 font-bold" />
                  <span>Confirmar y Enviar Pedido</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
