import { createClient } from '@/lib/supabase/client';
import type { OrderStatus, PaymentMethod, ReceiptType } from '@/types';

export const REPEAT_ORDER_STORAGE_KEY = 'starwaska_repeat_order';

export interface RepeatOrderPayloadItem {
  productId: string;
  productName: string;
  quantity: number;
  unitType: 'unit' | 'case';
}

export interface ClientOrderItemRecord {
  id: string;
  product_id: string | null;
  product_name: string;
  quantity: number;
  unit_price: number;
  subtotal: number;
}

export interface ClientDeliveryRecord {
  id: string;
  recipient_name: string;
  recipient_phone: string;
  delivery_address: string;
  delivery_notes: string | null;
  status: OrderStatus;
  latitude: number | null;
  longitude: number | null;
  driver_lat: number | null;
  driver_lng: number | null;
  driver_location_updated_at: string | null;
  assigned_at: string | null;
  picked_up_at: string | null;
  delivered_at: string | null;
}

export interface ClientReceiptRecord {
  id: string;
  receipt_type: ReceiptType;
  receipt_number: string;
  customer_name: string | null;
  customer_doc: string | null;
  issued_at: string;
  snapshot_data: Record<string, unknown> | null;
}

export interface ClientOrderRecord {
  id: string;
  order_number: string;
  order_type: 'pos' | 'delivery';
  status: OrderStatus;
  subtotal: number;
  delivery_fee: number;
  discount: number;
  total: number;
  notes: string | null;
  created_at: string;
  payment_method: PaymentMethod | null;
  payment_status: string | null;
  items: ClientOrderItemRecord[];
  delivery: ClientDeliveryRecord | null;
  receipt: ClientReceiptRecord | null;
}

function toOptionalNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function mapDeliveryRow(raw: Record<string, unknown>): ClientDeliveryRecord {
  const status = (raw.status as OrderStatus) || 'pending';
  const isInTransit = status === 'in_transit';
  return {
    id: String(raw.id || ''),
    recipient_name: String(raw.recipient_name || ''),
    recipient_phone: String(raw.recipient_phone || ''),
    delivery_address: String(raw.delivery_address || ''),
    delivery_notes:
      typeof raw.delivery_notes === 'string' ? raw.delivery_notes : null,
    status,
    latitude: toOptionalNumber(raw.latitude),
    longitude: toOptionalNumber(raw.longitude),
    driver_lat: isInTransit ? toOptionalNumber(raw.driver_lat) : null,
    driver_lng: isInTransit ? toOptionalNumber(raw.driver_lng) : null,
    driver_location_updated_at:
      isInTransit && typeof raw.driver_location_updated_at === 'string'
        ? raw.driver_location_updated_at
        : null,
    assigned_at: typeof raw.assigned_at === 'string' ? raw.assigned_at : null,
    picked_up_at: typeof raw.picked_up_at === 'string' ? raw.picked_up_at : null,
    delivered_at: typeof raw.delivered_at === 'string' ? raw.delivered_at : null,
  };
}

function mapRawOrder(row: Record<string, unknown>): ClientOrderRecord {
  const rawItems = Array.isArray(row.order_items)
    ? (row.order_items as Array<Record<string, unknown>>)
    : [];
  const rawDeliveries = Array.isArray(row.deliveries)
    ? (row.deliveries as Array<Record<string, unknown>>)
    : row.deliveries && typeof row.deliveries === 'object'
      ? [row.deliveries as Record<string, unknown>]
      : [];
  const rawReceipts = Array.isArray(row.receipts)
    ? (row.receipts as Array<Record<string, unknown>>)
    : row.receipts && typeof row.receipts === 'object'
      ? [row.receipts as Record<string, unknown>]
      : [];
  const rawPayments = Array.isArray(row.payments)
    ? (row.payments as Array<Record<string, unknown>>)
    : [];

  const firstDelivery = rawDeliveries[0] || null;
  const firstReceipt = rawReceipts[0] || null;
  const firstPayment = rawPayments[0] || null;

  const delivery: ClientDeliveryRecord | null = firstDelivery
    ? mapDeliveryRow(firstDelivery)
    : null;

  const receipt: ClientReceiptRecord | null = firstReceipt
    ? {
        id: String(firstReceipt.id || ''),
        receipt_type: (firstReceipt.receipt_type as ReceiptType) || 'boleta',
        receipt_number: String(firstReceipt.receipt_number || ''),
        customer_name:
          typeof firstReceipt.customer_name === 'string'
            ? firstReceipt.customer_name
            : null,
        customer_doc:
          typeof firstReceipt.customer_doc === 'string'
            ? firstReceipt.customer_doc
            : null,
        issued_at: String(firstReceipt.issued_at || row.created_at || ''),
        snapshot_data:
          firstReceipt.snapshot_data && typeof firstReceipt.snapshot_data === 'object'
            ? (firstReceipt.snapshot_data as Record<string, unknown>)
            : null,
      }
    : null;

  const items: ClientOrderItemRecord[] = rawItems.map((it) => {
    const productObj =
      it.products && typeof it.products === 'object'
        ? (it.products as Record<string, unknown>)
        : null;
    return {
      id: String(it.id || ''),
      product_id: typeof it.product_id === 'string' ? it.product_id : null,
      product_name: String(productObj?.name || 'Producto StarWaska'),
      quantity: Number(it.quantity) || 0,
      unit_price: Number(it.unit_price) || 0,
      subtotal: Number(it.subtotal) || 0,
    };
  });

  return {
    id: String(row.id || ''),
    order_number: String(row.order_number || ''),
    order_type: row.order_type === 'pos' ? 'pos' : 'delivery',
    status: (row.status as OrderStatus) || 'pending',
    subtotal: Number(row.subtotal) || 0,
    delivery_fee: Number(row.delivery_fee) || 0,
    discount: Number(row.discount) || 0,
    total: Number(row.total) || 0,
    notes: typeof row.notes === 'string' ? row.notes : null,
    created_at: String(row.created_at || ''),
    payment_method: (firstPayment?.payment_method as PaymentMethod) || null,
    payment_status:
      typeof firstPayment?.status === 'string' ? firstPayment.status : null,
    items,
    delivery,
    receipt,
  };
}

/**
 * Obtiene el historial de pedidos del usuario autenticado (respaldado por RLS customer_id = auth.uid()).
 * Permite ver estado, GPS en vivo del delivery y comprobantes emitidos sin ingresar códigos.
 */
export async function getMyOrders(): Promise<{
  orders: ClientOrderRecord[];
  error?: string;
}> {
  const supabase = createClient();

  try {
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return { orders: [], error: 'Debes iniciar sesión para ver tus pedidos.' };
    }

    const { data, error } = await supabase
      .from('orders')
      .select(
        `
        id,
        order_number,
        order_type,
        status,
        subtotal,
        delivery_fee,
        discount,
        total,
        notes,
        created_at,
        order_items (
          id,
          product_id,
          quantity,
          unit_price,
          subtotal,
          products ( name )
        ),
        deliveries (
          id,
          recipient_name,
          recipient_phone,
          delivery_address,
          delivery_notes,
          status,
          latitude,
          longitude,
          driver_lat,
          driver_lng,
          driver_location_updated_at,
          assigned_at,
          picked_up_at,
          delivered_at
        ),
        receipts (
          id,
          receipt_type,
          receipt_number,
          customer_name,
          customer_doc,
          issued_at,
          snapshot_data
        ),
        payments (
          payment_method,
          status
        )
      `
      )
      .eq('customer_id', user.id)
      .order('created_at', { ascending: false })
      .limit(100);

    if (error) {
      return {
        orders: [],
        error: 'No se pudieron cargar tus pedidos en este momento.',
      };
    }

    const rows = Array.isArray(data)
      ? (data as unknown as Array<Record<string, unknown>>)
      : [];
    return { orders: rows.map(mapRawOrder) };
  } catch {
    return {
      orders: [],
      error: 'Error de conexión al consultar tus pedidos.',
    };
  }
}

/**
 * Refresca el estado y coordenadas GPS en vivo de un pedido propio (sin código ni teléfono).
 */
export async function refreshMyOrderDelivery(orderId: string): Promise<{
  delivery: ClientDeliveryRecord | null;
  error?: string;
}> {
  const supabase = createClient();

  try {
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return { delivery: null, error: 'Sesión expirada.' };
    }

    const { data, error } = await supabase
      .from('orders')
      .select(
        `
        id,
        deliveries (
          id,
          recipient_name,
          recipient_phone,
          delivery_address,
          delivery_notes,
          status,
          latitude,
          longitude,
          driver_lat,
          driver_lng,
          driver_location_updated_at,
          assigned_at,
          picked_up_at,
          delivered_at
        )
      `
      )
      .eq('id', orderId)
      .eq('customer_id', user.id)
      .maybeSingle();

    if (error || !data) {
      return { delivery: null, error: 'No se pudo actualizar el seguimiento del pedido.' };
    }

    const row = data as unknown as Record<string, unknown>;
    const rawDeliveries = Array.isArray(row.deliveries)
      ? (row.deliveries as Array<Record<string, unknown>>)
      : row.deliveries && typeof row.deliveries === 'object'
        ? [row.deliveries as Record<string, unknown>]
        : [];
    const first = rawDeliveries[0];
    if (!first) return { delivery: null };

    return {
      delivery: mapDeliveryRow(first),
    };
  } catch {
    return { delivery: null, error: 'Error de red al actualizar el GPS.' };
  }
}
