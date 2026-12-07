"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { OrderStatus } from "@/types";
import { formatDatePeru } from "@/lib/utils";
import { Navigation, Clock, Store, MapPin, Truck } from "lucide-react";

interface DeliveryTrackingMapProps {
  storeLat: number;
  storeLng: number;
  storeName: string;
  destinationLat?: number | null;
  destinationLng?: number | null;
  destinationLabel?: string;
  driverLat?: number | null;
  driverLng?: number | null;
  driverName?: string | null;
  driverUpdatedAt?: string | null;
  status: OrderStatus;
  heightClassName?: string;
}

function createPin(color: string, innerSvg: string) {
  return L.divIcon({
    className: "starwaska-tracking-pin",
    html: `<div style="width:34px;height:34px;border-radius:9999px;background:${color};border:3px solid #ffffff;box-shadow:0 3px 10px rgba(15,23,42,0.3);display:flex;align-items:center;justify-content:center;color:#ffffff;">${innerSvg}</div>`,
    iconSize: [34, 34],
    iconAnchor: [17, 17],
  });
}

const STORE_ICON = createPin(
  "#d97706",
  `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M3 9l2-4h14l2 4"/><path d="M5 9v10h14V9"/><path d="M9 19v-6h6v6"/></svg>`
);

const DRIVER_ICON = createPin(
  "#7c3aed",
  `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><circle cx="5.5" cy="17.5" r="3"/><circle cx="18.5" cy="17.5" r="3"/><path d="M15 6h3l2 5h-5V6z"/><path d="M3 17.5V11h12v6.5"/></svg>`
);

const DEST_ICON = createPin(
  "#059669",
  `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>`
);

function createSafeTooltip(text: string): HTMLSpanElement {
  const span = document.createElement("span");
  span.textContent = text;
  return span;
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export default function DeliveryTrackingMap({
  storeLat,
  storeLng,
  storeName,
  destinationLat,
  destinationLng,
  destinationLabel = "Punto de entrega",
  driverLat,
  driverLng,
  driverName,
  driverUpdatedAt,
  status,
  heightClassName = "h-72",
}: DeliveryTrackingMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const lastFitKeyRef = useRef<string | null>(null);

  const safeStoreLat = Number.isFinite(storeLat) ? storeLat : -12.0683;
  const safeStoreLng = Number.isFinite(storeLng) ? storeLng : -75.2104;
  const hasDest =
    typeof destinationLat === "number" &&
    typeof destinationLng === "number" &&
    Number.isFinite(destinationLat) &&
    Number.isFinite(destinationLng);
  const hasLiveDriver =
    status === "in_transit" &&
    typeof driverLat === "number" &&
    typeof driverLng === "number" &&
    Number.isFinite(driverLat) &&
    Number.isFinite(driverLng);

  // Calcular distancia real y ETA aproximado (22 km/h promedio urbano)
  const originLat = hasLiveDriver ? (driverLat as number) : safeStoreLat;
  const originLng = hasLiveDriver ? (driverLng as number) : safeStoreLng;
  const distanceKm = hasDest
    ? haversineKm(originLat, originLng, destinationLat as number, destinationLng as number)
    : null;
  const etaMinutes =
    distanceKm !== null ? Math.max(3, Math.round((distanceKm / 22) * 60 + 4)) : null;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [safeStoreLat, safeStoreLng],
      zoom: 14,
      zoomControl: true,
    });

    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;
    lastFitKeyRef.current = null;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
      lastFitKeyRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!mapRef.current || !layerGroupRef.current) return;

    const group = layerGroupRef.current;
    group.clearLayers();

    const points: [number, number][] = [[safeStoreLat, safeStoreLng]];

    const storeMarker = L.marker([safeStoreLat, safeStoreLng], { icon: STORE_ICON });
    storeMarker.bindTooltip(createSafeTooltip(`Tienda: ${storeName}`), { direction: "top" });
    storeMarker.addTo(group);

    if (hasLiveDriver) {
      const dPt: [number, number] = [driverLat as number, driverLng as number];
      points.push(dPt);
      const driverMarker = L.marker(dPt, { icon: DRIVER_ICON });
      driverMarker.bindTooltip(
        createSafeTooltip(driverName ? `Motorizado: ${driverName}` : "Motorizado en ruta"),
        { direction: "top" }
      );
      driverMarker.addTo(group);
    }

    if (hasDest) {
      const destPt: [number, number] = [destinationLat as number, destinationLng as number];
      points.push(destPt);
      const destMarker = L.marker(destPt, { icon: DEST_ICON });
      destMarker.bindTooltip(createSafeTooltip(destinationLabel), { direction: "top" });
      destMarker.addTo(group);
    }

    if (points.length >= 2) {
      L.polyline(points, {
        color: hasLiveDriver ? "#7c3aed" : "#d97706",
        weight: 3.5,
        opacity: 0.85,
        dashArray: "8, 8",
      }).addTo(group);
    }

    const fitKey = `${safeStoreLat},${safeStoreLng}|${
      hasDest ? `${destinationLat},${destinationLng}` : "none"
    }`;

    if (lastFitKeyRef.current !== fitKey) {
      if (points.length >= 2) {
        mapRef.current.fitBounds(L.latLngBounds(points), { padding: [36, 36], maxZoom: 16 });
      } else {
        mapRef.current.setView([safeStoreLat, safeStoreLng], 15);
      }
      lastFitKeyRef.current = fitKey;
    }
  }, [
    safeStoreLat,
    safeStoreLng,
    storeName,
    hasDest,
    destinationLat,
    destinationLng,
    destinationLabel,
    hasLiveDriver,
    driverLat,
    driverLng,
    driverName,
  ]);

  return (
    <div className="space-y-2.5">
      {/* Barra superior de distancia / ETA / estado GPS */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1 font-bold text-amber-800">
            <Store className="w-3.5 h-3.5 text-amber-600" />
            <span>Tienda</span>
          </span>
          {hasLiveDriver && (
            <span className="inline-flex items-center gap-1 font-bold text-purple-800">
              <Truck className="w-3.5 h-3.5 text-purple-600" />
              <span>Motorizado GPS</span>
            </span>
          )}
          {hasDest && (
            <span className="inline-flex items-center gap-1 font-bold text-emerald-800">
              <MapPin className="w-3.5 h-3.5 text-emerald-600" />
              <span>Entrega</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-3 font-mono text-slate-700 font-bold">
          {distanceKm !== null && status !== "delivered" && status !== "cancelled" && (
            <>
              <span className="inline-flex items-center gap-1">
                <Navigation className="w-3.5 h-3.5 text-purple-600" />
                {distanceKm.toFixed(1)} km
              </span>
              {etaMinutes !== null && (
                <span className="inline-flex items-center gap-1 text-emerald-700">
                  <Clock className="w-3.5 h-3.5" />
                  ~{etaMinutes} min
                </span>
              )}
            </>
          )}
        </div>
      </div>

      {/* Mapa Leaflet / OpenStreetMap */}
      <div
        ref={containerRef}
        className={`w-full ${heightClassName} rounded-xl border border-slate-200 overflow-hidden z-0 relative`}
      />

      {/* Nota de última señal GPS */}
      {hasLiveDriver && driverUpdatedAt && (
        <p className="text-xs text-purple-700 font-medium flex items-center justify-between gap-2">
          <span>Señal GPS en vivo del motorizado activa</span>
          <span className="font-mono text-slate-500">
            Última actualización: {formatDatePeru(driverUpdatedAt)}
          </span>
        </p>
      )}
    </div>
  );
}
