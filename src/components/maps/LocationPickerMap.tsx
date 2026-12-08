"use client";

import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Crosshair, Loader2, MapPin } from "lucide-react";

interface LocationPickerMapProps {
  lat: number;
  lng: number;
  label?: string;
  heightClassName?: string;
  onChange: (coords: { lat: number; lng: number }) => void;
}

function createPinIcon(color = "#d97706") {
  return L.divIcon({
    className: "starwaska-map-pin",
    html: `<div style="width:32px;height:32px;display:flex;align-items:center;justify-content:center;">
      <svg width="32" height="32" viewBox="0 0 24 24" fill="${color}" stroke="#ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="filter:drop-shadow(0 2px 4px rgba(15,23,42,0.35));">
        <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"></path>
        <circle cx="12" cy="10" r="3" fill="#ffffff" stroke="none"></circle>
      </svg>
    </div>`,
    iconSize: [32, 32],
    iconAnchor: [16, 32],
  });
}

function roundCoord(val: number): number {
  return Math.round(val * 1000000) / 1000000;
}

export default function LocationPickerMap({
  lat,
  lng,
  label = "Ubicación seleccionada",
  heightClassName = "h-72",
  onChange,
}: LocationPickerMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const onChangeRef = useRef(onChange);
  const isMountedRef = useRef(true);

  const [isLocating, setIsLocating] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  // Inicializar mapa Leaflet con tiles oficiales gratuitos de OpenStreetMap
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const safeLat = Number.isFinite(lat) ? lat : -12.0683;
    const safeLng = Number.isFinite(lng) ? lng : -75.2104;

    const map = L.map(containerRef.current, {
      center: [safeLat, safeLng],
      zoom: 15,
      zoomControl: true,
    });

    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map);

    const marker = L.marker([safeLat, safeLng], {
      draggable: true,
      icon: createPinIcon(),
      title: label,
    }).addTo(map);

    marker.on("dragend", () => {
      const pos = marker.getLatLng();
      onChangeRef.current({ lat: roundCoord(pos.lat), lng: roundCoord(pos.lng) });
    });

    map.on("click", (e: L.LeafletMouseEvent) => {
      const next = { lat: roundCoord(e.latlng.lat), lng: roundCoord(e.latlng.lng) };
      marker.setLatLng([next.lat, next.lng]);
      onChangeRef.current(next);
    });

    mapRef.current = map;
    markerRef.current = marker;

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sincronizar marcador cuando cambian las coordenadas desde inputs o GPS
  useEffect(() => {
    if (!mapRef.current || !markerRef.current) return;
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

    const currentPos = markerRef.current.getLatLng();
    const moved =
      Math.abs(currentPos.lat - lat) > 0.000001 || Math.abs(currentPos.lng - lng) > 0.000001;

    if (moved) {
      markerRef.current.setLatLng([lat, lng]);
      mapRef.current.panTo([lat, lng], { animate: true });
    }
  }, [lat, lng]);

  const handleDetectGps = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGpsError("Tu navegador no soporta geolocalización GPS.");
      return;
    }

    setIsLocating(true);
    setGpsError(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (!isMountedRef.current) return;
        setIsLocating(false);
        const next = {
          lat: roundCoord(position.coords.latitude),
          lng: roundCoord(position.coords.longitude),
        };
        onChangeRef.current(next);
        if (mapRef.current && markerRef.current) {
          markerRef.current.setLatLng([next.lat, next.lng]);
          mapRef.current.setView([next.lat, next.lng], 16, { animate: true });
        }
      },
      () => {
        if (!isMountedRef.current) return;
        setIsLocating(false);
        setGpsError("No se pudo obtener tu GPS. Puedes hacer clic o arrastrar el pin en el mapa.");
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs text-slate-600 font-medium">
          <MapPin className="w-4 h-4 text-amber-600 flex-shrink-0" />
          <span>Haz clic en el mapa o arrastra el pin naranja para fijar la ubicación exacta.</span>
        </div>

        <button
          type="button"
          onClick={handleDetectGps}
          disabled={isLocating}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-xs font-bold shadow-sm transition-colors disabled:opacity-50"
        >
          {isLocating ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-600" />
          ) : (
            <Crosshair className="w-3.5 h-3.5 text-amber-600" />
          )}
          <span>Usar mi GPS actual</span>
        </button>
      </div>

      {gpsError && (
        <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 font-medium">
          {gpsError}
        </p>
      )}

      <div
        ref={containerRef}
        className={`w-full ${heightClassName} rounded-xl border border-slate-300 overflow-hidden z-0 relative`}
      />

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 font-mono">
        <span>Lat: {Number.isFinite(lat) ? lat.toFixed(6) : "—"}</span>
        <span>Lng: {Number.isFinite(lng) ? lng.toFixed(6) : "—"}</span>
        <span className="font-sans text-slate-400">OpenStreetMap · $0/mes</span>
      </div>
    </div>
  );
}
