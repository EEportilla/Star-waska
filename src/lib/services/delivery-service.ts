import { CartItem, Delivery, Order, OrderItem, OrderStatus, PaymentMethod, Profile } from '@/types';
import { createClient } from '@/lib/supabase/client';
import { getDistrictDeliveryFee } from '@/lib/pricing';

export interface CreateDeliveryOrderParams {
  recipientName: string;
  recipientPhone: string;
  deliveryAddress: string;
  district: string;
  deliveryNotes?: string;
  latitude?: number;
  longitude?: number;
  paymentMethod: PaymentMethod;
  amountToPayWith?: number;
  items: CartItem[];
  deliveryFee?: number;
  isCorporate?: boolean;
  companyRuc?: string;
  companyName?: string;
}

export interface DeliveryOrderResult {
  success: boolean;
  error?: string;
  order?: Order;
  delivery?: Delivery;
  orderNumber: string;
}

export interface ActiveDriver {
  id: string;
  full_name: string;
  phone: string | null;
  active_orders_count: number;
}

export interface UpdateDeliveryStatusResult {
  success: boolean;
  error?: string;
  updatedAt?: string;
}

interface RpcDeliveryItem {
  product_id: string;
  product_name: string;
  unit_type: 'unit' | 'case';
  ordered_quantity: number;
  quantity: number;
  unit_price: number;
  subtotal: number;
}

const DELIVERY_ORDERS_SELECT =
  'id, order_number, customer_id, cashier_id, order_type, status, subtotal, tax, discount, delivery_fee, total, notes, created_at, updated_at, delivery:deliveries(id, order_id, driver_id, recipient_name, recipient_phone, delivery_address, latitude, longitude, delivery_notes, status, assigned_at, picked_up_at, delivered_at, created_at, driver:profiles(id, full_name, phone, role, is_active, created_at, updated_at)), items:order_items(id, order_id, product_id, quantity, unit_price, subtotal, product:products(id, name, barcode, price, current_stock, image_url)), payment:payments(id, order_id, payment_method, amount_paid, change_given, transaction_reference, status, paid_at)';

/**
 * Crea un pedido de delivery atómicamente vía RPC create_delivery_order en PostgreSQL.
 * Inserta orders, order_items, deliveries, payments, descuenta stock y registra Kardex en una sola transacción.
 */
export async function createOnlineDeliveryOrder(
  params: CreateDeliveryOrderParams
): Promise<DeliveryOrderResult> {
  if (!params.items || params.items.length === 0) {
    return {
      success: false,
      error: 'El carrito de pedido está vacío.',
      orderNumber: '',
    };
  }

  const supabase = createClient();

  const formattedItems = params.items.map((ci) => ({
    product_id: ci.product.id,
    quantity: ci.quantity,
    unit_type: ci.unit_type === 'case' ? 'case' : 'unit',
  }));

  try {
    const rpcCall = supabase.rpc('create_delivery_order', {
      p_recipient_name: params.recipientName.trim(),
      p_recipient_phone: params.recipientPhone.trim(),
      p_delivery_address: params.deliveryAddress.trim(),
      p_district: params.district.trim(),
      p_delivery_notes: params.deliveryNotes?.trim() || null,
      p_latitude: params.latitude ?? -12.0683,
      p_longitude: params.longitude ?? -75.2104,
      p_payment_method: params.paymentMethod,
      p_amount_to_pay_with: params.paymentMethod === 'cash' ? (params.amountToPayWith ?? null) : null,
      p_items: formattedItems,
      p_is_corporate: Boolean(params.isCorporate),
      p_company_ruc: params.isCorporate ? params.companyRuc?.trim() || null : null,
      p_company_name: params.isCorporate ? params.companyName?.trim() || null : null,
    });

    const timeout = new Promise<never>((_, reject) =>
      setTimeout(
        () =>
          reject(
            new Error('Tiempo de espera agotado al registrar el pedido (10s). Verifica tu conexión.')
          ),
        10000
      )
    );

    const { data, error } = await Promise.race([rpcCall, timeout]);

    if (error || !data) {
      return {
        success: false,
        error: error?.message || 'No se pudo registrar el pedido en el servidor.',
        orderNumber: '',
      };
    }

    const createdAt = String(data.created_at || new Date().toISOString());
    const orderId = String(data.order_id);
    const deliveryId = String(data.delivery_id);
    const paymentId = String(data.payment_id);
    const orderNumber = String(data.order_number);
    const subtotal = Number(data.subtotal);
    const tax = Number(data.tax);
    const deliveryFee = Number(data.delivery_fee ?? getDistrictDeliveryFee(params.district));
    const total = Number(data.total);
    const amountPaid = Number(data.amount_paid);
    const changeGiven = Number(data.change_given ?? 0);
    const notes = data.notes ? String(data.notes) : null;

    const rpcItems: RpcDeliveryItem[] = Array.isArray(data.items) ? data.items : [];
    const orderItems: OrderItem[] = rpcItems.map((it, idx) => {
      const matchedProduct = params.items.find((ci) => ci.product.id === it.product_id)?.product;
      return {
        id: `${orderId}-item-${idx}`,
        order_id: orderId,
        product_id: it.product_id,
        quantity: Number(it.quantity),
        unit_price: Number(it.unit_price),
        subtotal: Number(it.subtotal),
        product: matchedProduct,
      };
    });

    const delivery: Delivery = {
      id: deliveryId,
      order_id: orderId,
      driver_id: null,
      recipient_name: params.recipientName.trim(),
      recipient_phone: params.recipientPhone.trim(),
      delivery_address: `${params.deliveryAddress.trim()}, ${params.district.trim()}`,
      latitude: params.latitude ?? -12.0683,
      longitude: params.longitude ?? -75.2104,
      delivery_notes: notes,
      status: 'pending',
      created_at: createdAt,
    };

    const order: Order = {
      id: orderId,
      order_number: orderNumber,
      customer_id: null,
      cashier_id: null,
      order_type: 'delivery',
      status: 'pending',
      subtotal,
      tax,
      discount: 0,
      delivery_fee: deliveryFee,
      total,
      notes,
      created_at: createdAt,
      updated_at: createdAt,
      items: orderItems,
      delivery,
      payment: {
        id: paymentId,
        order_id: orderId,
        payment_method: params.paymentMethod,
        amount_paid: amountPaid,
        change_given: changeGiven,
        status: 'pending',
        paid_at: createdAt,
      },
    };

    return {
      success: true,
      order,
      delivery,
      orderNumber,
    };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Error de conexión al registrar el pedido.',
      orderNumber: '',
    };
  }
}

/**
 * Consulta órdenes de delivery reales desde PostgreSQL (sin inyectar pedidos mock).
 */
export async function getActiveDeliveryOrders(limit = 100): Promise<Order[]> {
  try {
    const supabase = createClient();
    const query = supabase
      .from('orders')
      .select(DELIVERY_ORDERS_SELECT)
      .eq('order_type', 'delivery')
      .order('created_at', { ascending: false })
      .limit(limit);

    const timeout = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('Tiempo de espera agotado al consultar pedidos delivery.')), 6000)
    );

    const { data, error } = await Promise.race([query, timeout]);

    if (error || !data) {
      console.warn('Error al consultar pedidos delivery en Supabase:', error?.message);
      return [];
    }

    return (data as unknown as Record<string, unknown>[]).map((ord) => {
      const rawDelivery = ord.delivery;
      const deliveryObj = Array.isArray(rawDelivery) ? rawDelivery[0] || null : rawDelivery;

      const rawPayment = ord.payment;
      const paymentObj = Array.isArray(rawPayment) ? rawPayment[0] || null : rawPayment;

      const rawItems = Array.isArray(ord.items) ? (ord.items as Record<string, unknown>[]) : [];

      return {
        ...ord,
        subtotal: Number(ord.subtotal),
        tax: Number(ord.tax),
        discount: Number(ord.discount ?? 0),
        delivery_fee: Number(ord.delivery_fee),
        total: Number(ord.total),
        delivery: deliveryObj || undefined,
        payment: paymentObj || undefined,
        items: rawItems.map((it) => ({
          ...it,
          quantity: Number(it.quantity),
          unit_price: Number(it.unit_price),
          subtotal: Number(it.subtotal),
        })),
      } as Order;
    });
  } catch (err) {
    console.warn('Error al consultar pedidos delivery en Supabase:', err);
    return [];
  }
}

/**
 * Obtiene repartidores reales activos desde public.profiles vía RPC get_active_drivers.
 */
export async function getActiveDriversFromDb(): Promise<ActiveDriver[]> {
  try {
    const supabase = createClient();
    const { data, error } = await supabase.rpc('get_active_drivers');

    if (error || !Array.isArray(data)) {
      console.warn('Error al consultar repartidores activos:', error?.message);
      return [];
    }

    return data.map((row: Record<string, unknown>) => ({
      id: String(row.id),
      full_name: String(row.full_name || 'Repartidor'),
      phone: row.phone ? String(row.phone) : null,
      active_orders_count: Number(row.active_orders_count ?? 0),
    }));
  } catch (err) {
    console.warn('Error al consultar repartidores activos:', err);
    return [];
  }
}

/**
 * Convierte un ActiveDriver en Profile parcial compatible con Delivery.driver
 */
export function activeDriverToProfile(driver: ActiveDriver): Profile {
  const now = new Date().toISOString();
  return {
    id: driver.id,
    full_name: driver.full_name,
    phone: driver.phone,
    role: 'driver',
    is_active: true,
    created_at: now,
    updated_at: now,
  };
}

/**
 * Actualiza estado y/o repartidor atómicamente vía RPC update_delivery_status.
 * Al cancelar, revierte stock e inserta movimiento 'cancellation' en Kardex dentro de PostgreSQL.
 */
export async function updateDeliveryStatusInDb(
  orderId: string,
  status: OrderStatus,
  driverId?: string
): Promise<UpdateDeliveryStatusResult> {
  try {
    const supabase = createClient();

    const rpcCall = supabase.rpc('update_delivery_status', {
      p_order_id: orderId,
      p_status: status,
      p_driver_id: driverId || null,
    });

    const timeout = new Promise<never>((_, reject) =>
      setTimeout(
        () => reject(new Error('Tiempo de espera agotado al actualizar el estado del despacho (10s).')),
        10000
      )
    );

    const { data, error } = await Promise.race([rpcCall, timeout]);

    if (error || !data) {
      return {
        success: false,
        error: error?.message || 'No se pudo actualizar el estado del pedido.',
      };
    }

    return {
      success: true,
      updatedAt: data.updated_at ? String(data.updated_at) : new Date().toISOString(),
    };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Error de conexión al actualizar el pedido.',
    };
  }
}
