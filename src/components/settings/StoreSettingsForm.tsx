"use client";

import { useState, useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import type { StoreSettings } from "@/types";
import { updateStoreSettings } from "@/lib/services/settings-service";
import {
  Building2,
  MapPin,
  Phone,
  Clock,
  Truck,
  Save,
  Loader2,
  AlertCircle,
  MessageCircle,
  FileText,
} from "lucide-react";

const LocationPickerMap = dynamic(() => import("@/components/maps/LocationPickerMap"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-80 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-center text-sm text-slate-500">
      Cargando mapa interactivo OpenStreetMap...
    </div>
  ),
});

interface StoreSettingsFormProps {
  initialSettings: StoreSettings;
  onSaved: (settings: StoreSettings) => void;
}

export function StoreSettingsForm({ initialSettings, onSaved }: StoreSettingsFormProps) {
  const [businessName, setBusinessName] = useState(initialSettings.business_name);
  const [businessTagline, setBusinessTagline] = useState(initialSettings.business_tagline);
  const [legalName, setLegalName] = useState(initialSettings.legal_name);
  const [ruc, setRuc] = useState(initialSettings.ruc);
  const [phone, setPhone] = useState(initialSettings.phone);
  const [whatsapp, setWhatsapp] = useState(initialSettings.whatsapp);
  const [address, setAddress] = useState(initialSettings.address);
  const [city, setCity] = useState(initialSettings.city);
  const [openingHours, setOpeningHours] = useState(initialSettings.opening_hours);
  const [storeLat, setStoreLat] = useState(initialSettings.store_lat);
  const [storeLng, setStoreLng] = useState(initialSettings.store_lng);
  const [freeDeliveryMin, setFreeDeliveryMin] = useState(
    String(initialSettings.free_delivery_min_amount ?? 0)
  );
  const [requireClientApproval, setRequireClientApproval] = useState(
    initialSettings.require_client_approval !== false
  );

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
    setBusinessName(initialSettings.business_name);
    setBusinessTagline(initialSettings.business_tagline);
    setLegalName(initialSettings.legal_name);
    setRuc(initialSettings.ruc);
    setPhone(initialSettings.phone);
    setWhatsapp(initialSettings.whatsapp);
    setAddress(initialSettings.address);
    setCity(initialSettings.city);
    setOpeningHours(initialSettings.opening_hours);
    setStoreLat(initialSettings.store_lat);
    setStoreLng(initialSettings.store_lng);
    setFreeDeliveryMin(String(initialSettings.free_delivery_min_amount ?? 0));
    setRequireClientApproval(initialSettings.require_client_approval !== false);
  }, [initialSettings]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;

    const cleanRuc = ruc.trim();
    if (cleanRuc && !/^\d{11}$/.test(cleanRuc)) {
      setErrorMessage("El RUC debe contener exactamente 11 dígitos numéricos (o quedar vacío).");
      return;
    }

    const parsedFreeMin = Number(freeDeliveryMin || "0");
    if (!Number.isFinite(parsedFreeMin) || parsedFreeMin < 0) {
      setErrorMessage("El monto mínimo para envío gratis debe ser 0 o un monto positivo.");
      return;
    }

    setIsSaving(true);
    setErrorMessage(null);

    const res = await updateStoreSettings({
      business_name: businessName,
      business_tagline: businessTagline,
      legal_name: legalName,
      ruc: cleanRuc,
      phone,
      whatsapp,
      address,
      city,
      opening_hours: openingHours,
      store_lat: storeLat,
      store_lng: storeLng,
      free_delivery_min_amount: parsedFreeMin,
      require_client_approval: requireClientApproval,
    });

    if (!isMountedRef.current) return;
    setIsSaving(false);

    if (!res.success || !res.settings) {
      setErrorMessage(res.error || "No se pudo guardar la configuración.");
      return;
    }

    onSaved(res.settings);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {errorMessage && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-bold flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-600" />
          <span>{errorMessage}</span>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Columna Izquierda: Identidad Corporativa y Reglas */}
        <div className="xl:col-span-6 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-5">
          <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 border border-amber-200 flex items-center justify-center flex-shrink-0">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-black text-slate-900">
                Identidad de la Empresa & Comprobantes
              </h2>
              <p className="text-sm text-slate-600">
                Estos datos se muestran en la tienda online, tickets térmicos y rastreo.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="cfg-business-name" className="text-xs font-bold text-slate-700 block mb-1">
                Nombre Comercial *
              </label>
              <input
                id="cfg-business-name"
                type="text"
                required
                maxLength={80}
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
              />
            </div>

            <div>
              <label htmlFor="cfg-ruc" className="text-xs font-bold text-slate-700 block mb-1">
                RUC (11 dígitos)
              </label>
              <div className="relative">
                <FileText className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  id="cfg-ruc"
                  type="text"
                  inputMode="numeric"
                  maxLength={11}
                  value={ruc}
                  onChange={(e) => setRuc(e.target.value.replace(/\D/g, ""))}
                  placeholder="20608945123"
                  className="w-full pl-9 pr-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                />
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="cfg-legal-name" className="text-xs font-bold text-slate-700 block mb-1">
              Razón Social
            </label>
            <input
              id="cfg-legal-name"
              type="text"
              maxLength={120}
              value={legalName}
              onChange={(e) => setLegalName(e.target.value)}
              className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
            />
          </div>

          <div>
            <label htmlFor="cfg-tagline" className="text-xs font-bold text-slate-700 block mb-1">
              Eslogan / Descripción Corta
            </label>
            <input
              id="cfg-tagline"
              type="text"
              maxLength={120}
              value={businessTagline}
              onChange={(e) => setBusinessTagline(e.target.value)}
              className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="cfg-phone" className="text-xs font-bold text-slate-700 block mb-1">
                Teléfono Visible
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  id="cfg-phone"
                  type="tel"
                  maxLength={25}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                />
              </div>
            </div>

            <div>
              <label htmlFor="cfg-whatsapp" className="text-xs font-bold text-slate-700 block mb-1">
                WhatsApp Oficial (con 51)
              </label>
              <div className="relative">
                <MessageCircle className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-emerald-500" />
                <input
                  id="cfg-whatsapp"
                  type="text"
                  inputMode="numeric"
                  maxLength={15}
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value.replace(/\D/g, ""))}
                  placeholder="51964123456"
                  className="w-full pl-9 pr-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="cfg-address" className="text-xs font-bold text-slate-700 block mb-1">
                Dirección del Local *
              </label>
              <input
                id="cfg-address"
                type="text"
                required
                maxLength={140}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
              />
            </div>

            <div>
              <label htmlFor="cfg-city" className="text-xs font-bold text-slate-700 block mb-1">
                Ciudad / País
              </label>
              <input
                id="cfg-city"
                type="text"
                maxLength={80}
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="cfg-hours" className="text-xs font-bold text-slate-700 block mb-1">
                Horario de Atención
              </label>
              <div className="relative">
                <Clock className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  id="cfg-hours"
                  type="text"
                  maxLength={100}
                  value={openingHours}
                  onChange={(e) => setOpeningHours(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                />
              </div>
            </div>

            <div>
              <label htmlFor="cfg-free-delivery" className="text-xs font-bold text-slate-700 block mb-1">
                Envío Gratis desde (S/ · 0 = desactivado)
              </label>
              <div className="relative">
                <Truck className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-emerald-600" />
                <input
                  id="cfg-free-delivery"
                  type="number"
                  min={0}
                  step="0.01"
                  value={freeDeliveryMin}
                  onChange={(e) => setFreeDeliveryMin(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                />
              </div>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 flex items-center justify-between gap-3">
            <div>
              <span className="text-xs font-bold text-slate-900 block">
                Exigir aprobación comercial del gerente para pedir (Modo B2B)
              </span>
              <span className="text-xs text-slate-600 block mt-0.5">
                {requireClientApproval
                  ? "Solo clientes con la casilla 'Habilitado para pedir' marcada en Usuarios pueden enviar pedidos."
                  : "Abierto: permite pedidos de clientes invitados sin aprobación previa."}
              </span>
            </div>
            <input
              type="checkbox"
              checked={requireClientApproval}
              onChange={(e) => setRequireClientApproval(e.target.checked)}
              aria-label="Exigir aprobación comercial para pedir"
              className="w-4 h-4 accent-amber-600 cursor-pointer flex-shrink-0"
            />
          </div>
        </div>

        {/* Columna Derecha: Mapa Interactivo Leaflet / OpenStreetMap */}
        <div className="xl:col-span-6 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
              <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 border border-blue-200 flex items-center justify-center flex-shrink-0">
                <MapPin className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-black text-slate-900">
                  Ubicación GPS del Local (Punto de Partida)
                </h2>
                <p className="text-sm text-slate-600">
                  Fija el pin exacto de tu tienda para el mapa de despachos y rastreo en vivo.
                </p>
              </div>
            </div>

            <LocationPickerMap
              lat={storeLat}
              lng={storeLng}
              label={businessName || "Local Principal"}
              heightClassName="h-80"
              onChange={({ lat, lng }) => {
                setStoreLat(lat);
                setStoreLng(lng);
              }}
            />

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div>
                <label htmlFor="cfg-lat" className="text-xs font-bold text-slate-700 block mb-1">
                  Latitud
                </label>
                <input
                  id="cfg-lat"
                  type="number"
                  step="0.000001"
                  min={-90}
                  max={90}
                  value={storeLat}
                  onChange={(e) => {
                    const parsed = parseFloat(e.target.value);
                    if (Number.isFinite(parsed)) setStoreLat(parsed);
                  }}
                  className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                />
              </div>
              <div>
                <label htmlFor="cfg-lng" className="text-xs font-bold text-slate-700 block mb-1">
                  Longitud
                </label>
                <input
                  id="cfg-lng"
                  type="number"
                  step="0.000001"
                  min={-180}
                  max={180}
                  value={storeLng}
                  onChange={(e) => {
                    const parsed = parseFloat(e.target.value);
                    if (Number.isFinite(parsed)) setStoreLng(parsed);
                  }}
                  className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                />
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 flex justify-end">
            <button
              type="submit"
              disabled={isSaving}
              className="px-6 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold flex items-center gap-2 shadow-sm transition-colors disabled:opacity-50"
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Guardando configuración...</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4 text-amber-400" />
                  <span>Guardar Datos y Ubicación</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}
