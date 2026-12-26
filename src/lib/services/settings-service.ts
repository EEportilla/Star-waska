import { createClient } from '@/lib/supabase/client';
import type { DeliveryZone, StoreSettings } from '@/types';
import { HUANCAYO_DISTRICTS, roundMoney } from '@/lib/pricing';

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  id: 1,
  business_name: 'StarWaska',
  business_tagline: 'Distribuidora de Bebidas & Delivery Express',
  legal_name: 'StarWaska E.I.R.L.',
  ruc: '20608945123',
  phone: '+51 964 123 456',
  whatsapp: '51964123456',
  address: 'Av. San Carlos 1980',
  city: 'Huancayo, Perú',
  opening_hours: 'Lun - Dom: 10:00 AM - 11:30 PM',
  store_lat: -12.0683,
  store_lng: -75.2104,
  free_delivery_min_amount: 0,
  require_client_approval: true,
};

export const DEFAULT_DELIVERY_ZONES: DeliveryZone[] = HUANCAYO_DISTRICTS.map((d, idx) => ({
  id: `default-zone-${idx + 1}`,
  name: d.name,
  fee: d.fee,
  min_order_amount: 0,
  estimated_minutes: 35,
  center_lat: d.lat,
  center_lng: d.lng,
  display_order: idx + 1,
  is_active: true,
}));

function mapSettingsRow(row: Record<string, unknown>): StoreSettings {
  return {
    id: Number(row.id ?? 1),
    business_name: String(row.business_name || DEFAULT_STORE_SETTINGS.business_name),
    business_tagline: String(row.business_tagline || DEFAULT_STORE_SETTINGS.business_tagline),
    legal_name: String(row.legal_name || DEFAULT_STORE_SETTINGS.legal_name),
    ruc: String(row.ruc ?? ''),
    phone: String(row.phone || DEFAULT_STORE_SETTINGS.phone),
    whatsapp: String(row.whatsapp || DEFAULT_STORE_SETTINGS.whatsapp),
    address: String(row.address || DEFAULT_STORE_SETTINGS.address),
    city: String(row.city || DEFAULT_STORE_SETTINGS.city),
    opening_hours: String(row.opening_hours || DEFAULT_STORE_SETTINGS.opening_hours),
    store_lat: Number(row.store_lat ?? DEFAULT_STORE_SETTINGS.store_lat),
    store_lng: Number(row.store_lng ?? DEFAULT_STORE_SETTINGS.store_lng),
    free_delivery_min_amount: roundMoney(Number(row.free_delivery_min_amount ?? 0)),
    require_client_approval: row.require_client_approval !== false,
    updated_at: row.updated_at ? String(row.updated_at) : undefined,
  };
}

function mapZoneRow(row: Record<string, unknown>): DeliveryZone {
  return {
    id: String(row.id),
    name: String(row.name || ''),
    fee: roundMoney(Number(row.fee ?? 0)),
    min_order_amount: roundMoney(Number(row.min_order_amount ?? 0)),
    estimated_minutes: Number(row.estimated_minutes ?? 35),
    center_lat: Number(row.center_lat ?? -12.0683),
    center_lng: Number(row.center_lng ?? -75.2104),
    display_order: Number(row.display_order ?? 0),
    is_active: row.is_active !== false,
    created_at: row.created_at ? String(row.created_at) : undefined,
    updated_at: row.updated_at ? String(row.updated_at) : undefined,
  };
}

export async function getStoreSettings(): Promise<StoreSettings> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!supabaseUrl || supabaseUrl.includes('mock')) {
    return DEFAULT_STORE_SETTINGS;
  }

  try {
    const supabase = createClient();
    const { data, error } = await supabase
      .from('store_settings')
      .select(
        'id, business_name, business_tagline, legal_name, ruc, phone, whatsapp, address, city, opening_hours, store_lat, store_lng, free_delivery_min_amount, require_client_approval, updated_at'
      )
      .eq('id', 1)
      .single();

    if (error || !data) {
      return DEFAULT_STORE_SETTINGS;
    }

    return mapSettingsRow(data as Record<string, unknown>);
  } catch {
    return DEFAULT_STORE_SETTINGS;
  }
}

export async function getDeliveryZones(options?: {
  includeInactive?: boolean;
  allowFallback?: boolean;
}): Promise<DeliveryZone[]> {
  const includeInactive = options?.includeInactive === true;
  const allowFallback = options?.allowFallback !== false;

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!supabaseUrl || supabaseUrl.includes('mock')) {
    return allowFallback ? DEFAULT_DELIVERY_ZONES : [];
  }

  try {
    const supabase = createClient();
    let query = supabase
      .from('delivery_zones')
      .select(
        'id, name, fee, min_order_amount, estimated_minutes, center_lat, center_lng, display_order, is_active, created_at, updated_at'
      )
      .order('display_order', { ascending: true })
      .order('name', { ascending: true });

    if (!includeInactive) {
      query = query.eq('is_active', true);
    }

    const { data, error } = await query;

    if (error || !data) {
      return allowFallback ? DEFAULT_DELIVERY_ZONES : [];
    }

    if (data.length === 0 && allowFallback && !includeInactive) {
      return DEFAULT_DELIVERY_ZONES;
    }

    return (data as Record<string, unknown>[]).map(mapZoneRow);
  } catch {
    return allowFallback ? DEFAULT_DELIVERY_ZONES : [];
  }
}

export interface SaveSettingsResult {
  success: boolean;
  settings?: StoreSettings;
  error?: string;
}

export async function updateStoreSettings(
  input: Omit<StoreSettings, 'id' | 'updated_at'>
): Promise<SaveSettingsResult> {
  const cleanName = input.business_name.trim();
  const cleanRuc = input.ruc.trim();
  const cleanLat = Number(input.store_lat);
  const cleanLng = Number(input.store_lng);
  const cleanFreeMin = roundMoney(Number(input.free_delivery_min_amount));

  if (cleanName.length < 2) {
    return { success: false, error: 'El nombre comercial debe tener al menos 2 caracteres.' };
  }
  if (cleanRuc && !/^\d{11}$/.test(cleanRuc)) {
    return { success: false, error: 'El RUC debe tener exactamente 11 dígitos numéricos.' };
  }
  if (!Number.isFinite(cleanLat) || cleanLat < -90 || cleanLat > 90) {
    return { success: false, error: 'La latitud de la tienda no es válida.' };
  }
  if (!Number.isFinite(cleanLng) || cleanLng < -180 || cleanLng > 180) {
    return { success: false, error: 'La longitud de la tienda no es válida.' };
  }
  if (!Number.isFinite(cleanFreeMin) || cleanFreeMin < 0) {
    return { success: false, error: 'El monto mínimo para envío gratis no puede ser negativo.' };
  }

  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const { data, error } = await supabase
      .from('store_settings')
      .upsert(
        {
          id: 1,
          business_name: cleanName,
          business_tagline: input.business_tagline.trim() || DEFAULT_STORE_SETTINGS.business_tagline,
          legal_name: input.legal_name.trim() || cleanName,
          ruc: cleanRuc,
          phone: input.phone.trim(),
          whatsapp: input.whatsapp.replace(/\D/g, ''),
          address: input.address.trim(),
          city: input.city.trim(),
          opening_hours: input.opening_hours.trim(),
          store_lat: cleanLat,
          store_lng: cleanLng,
          free_delivery_min_amount: cleanFreeMin,
          require_client_approval: Boolean(input.require_client_approval),
          updated_at: new Date().toISOString(),
          updated_by: user?.id ?? null,
        },
        { onConflict: 'id' }
      )
      .select(
        'id, business_name, business_tagline, legal_name, ruc, phone, whatsapp, address, city, opening_hours, store_lat, store_lng, free_delivery_min_amount, require_client_approval, updated_at'
      )
      .single();

    if (error || !data) {
      return {
        success: false,
        error: 'No se pudo guardar la configuración. Verifica tus permisos de administrador.',
      };
    }

    return { success: true, settings: mapSettingsRow(data as Record<string, unknown>) };
  } catch {
    return { success: false, error: 'Error de conexión al guardar la configuración.' };
  }
}

export interface SaveZoneInput {
  id?: string;
  name: string;
  fee: number;
  min_order_amount: number;
  estimated_minutes: number;
  center_lat: number;
  center_lng: number;
  display_order: number;
  is_active: boolean;
}

export interface SaveZoneResult {
  success: boolean;
  zone?: DeliveryZone;
  error?: string;
}

export async function saveDeliveryZone(input: SaveZoneInput): Promise<SaveZoneResult> {
  const cleanName = input.name.trim();
  const fee = roundMoney(Number(input.fee));
  const minOrder = roundMoney(Number(input.min_order_amount));
  const estMinutes = Math.round(Number(input.estimated_minutes));
  const lat = Number(input.center_lat);
  const lng = Number(input.center_lng);

  if (cleanName.length < 2) {
    return { success: false, error: 'El nombre de la zona debe tener al menos 2 caracteres.' };
  }
  if (!Number.isFinite(fee) || fee < 0) {
    return { success: false, error: 'La tarifa de envío no puede ser negativa.' };
  }
  if (!Number.isFinite(minOrder) || minOrder < 0) {
    return { success: false, error: 'El pedido mínimo no puede ser negativo.' };
  }
  if (!Number.isFinite(estMinutes) || estMinutes < 5 || estMinutes > 360) {
    return { success: false, error: 'El tiempo estimado debe estar entre 5 y 360 minutos.' };
  }
  if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
    return { success: false, error: 'Las coordenadas de la zona no son válidas.' };
  }

  try {
    const supabase = createClient();

    // Defensa en profundidad: evitar desactivar la última zona activa
    if (input.id && !input.is_active) {
      const { count, error: countError } = await supabase
        .from('delivery_zones')
        .select('id', { count: 'exact', head: true })
        .eq('is_active', true)
        .neq('id', input.id);

      if (countError) {
        return { success: false, error: 'No se pudo verificar la cantidad de zonas activas.' };
      }
      if ((count ?? 0) === 0) {
        return { success: false, error: 'Debe permanecer al menos una zona de delivery activa.' };
      }
    }

    const payload = {
      name: cleanName,
      fee,
      min_order_amount: minOrder,
      estimated_minutes: estMinutes,
      center_lat: lat,
      center_lng: lng,
      display_order: Number.isFinite(Number(input.display_order))
        ? Math.round(Number(input.display_order))
        : 0,
      is_active: input.is_active,
      updated_at: new Date().toISOString(),
    };

    const query = input.id
      ? supabase
          .from('delivery_zones')
          .update(payload)
          .eq('id', input.id)
          .select(
            'id, name, fee, min_order_amount, estimated_minutes, center_lat, center_lng, display_order, is_active, created_at, updated_at'
          )
          .single()
      : supabase
          .from('delivery_zones')
          .insert(payload)
          .select(
            'id, name, fee, min_order_amount, estimated_minutes, center_lat, center_lng, display_order, is_active, created_at, updated_at'
          )
          .single();

    const { data, error } = await query;

    if (error || !data) {
      if (error?.code === '23505') {
        return { success: false, error: 'Ya existe una zona de cobertura con ese nombre.' };
      }
      return { success: false, error: 'No se pudo guardar la zona de delivery.' };
    }

    return { success: true, zone: mapZoneRow(data as Record<string, unknown>) };
  } catch {
    return { success: false, error: 'Error de conexión al guardar la zona de delivery.' };
  }
}

export async function toggleDeliveryZoneActive(
  zoneId: string,
  nextActive: boolean
): Promise<SaveZoneResult> {
  try {
    const supabase = createClient();

    if (!nextActive) {
      const { count, error: countError } = await supabase
        .from('delivery_zones')
        .select('id', { count: 'exact', head: true })
        .eq('is_active', true)
        .neq('id', zoneId);

      if (countError) {
        return { success: false, error: 'No se pudo verificar la cantidad de zonas activas.' };
      }
      if ((count ?? 0) === 0) {
        return { success: false, error: 'Debe quedar al menos una zona de delivery activa.' };
      }
    }

    const { data, error } = await supabase
      .from('delivery_zones')
      .update({
        is_active: nextActive,
        updated_at: new Date().toISOString(),
      })
      .eq('id', zoneId)
      .select(
        'id, name, fee, min_order_amount, estimated_minutes, center_lat, center_lng, display_order, is_active, created_at, updated_at'
      )
      .single();

    if (error || !data) {
      return { success: false, error: 'No se pudo cambiar el estado de la zona.' };
    }

    return { success: true, zone: mapZoneRow(data as Record<string, unknown>) };
  } catch {
    return { success: false, error: 'Error de conexión al actualizar la zona.' };
  }
}
