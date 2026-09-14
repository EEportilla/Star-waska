import { CartItem, Delivery, Order, OrderItem, PaymentMethod } from '@/types';

export interface CreateDeliveryOrderParams {
  recipientName: string;
  recipientPhone: string;
  deliveryAddress: string;
  district: string;
  deliveryNotes?: string;
  latitude?: number;
  longitude?: number;
  items: CartItem[];
  paymentMethod: PaymentMethod;
  amountToPayWith?: number; // In case of cash on delivery (para llevar vuelto)
  deliveryFee?: number;
}

export interface DeliveryOrderResult {
  success: boolean;
  order: Order;
  delivery: Delivery;
  orderNumber: string;
}

// Initial active deliveries for demonstration
export const INITIAL_ACTIVE_ORDERS: Order[] = [
  {
    id: 'ord-del-001',
    order_number: 'ORD-20260912-1042',
    customer_id: null,
    cashier_id: null,
    order_type: 'delivery',
    status: 'in_transit',
    subtotal: 77.9,
    tax: 11.88,
    discount: 0,
    delivery_fee: 6.0,
    total: 83.9,
    notes: 'Llamar al llegar, portón negro',
    created_at: new Date(Date.now() - 1000 * 60 * 25).toISOString(),
    updated_at: new Date(Date.now() - 1000 * 60 * 5).toISOString(),
    items: [
      {
        id: 'item-001',
        order_id: 'ord-del-001',
        product_id: 'prod-005',
        quantity: 1,
        unit_price: 39.9,
        subtotal: 39.9,
        product: {
          id: 'prod-005',
          name: 'Pisco Quebranta Tabernero 750ml',
          price: 39.9,
          current_stock: 24,
          min_stock_alert: 6,
          is_active: true,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
      },
      {
        id: 'item-002',
        order_id: 'ord-del-001',
        product_id: 'prod-003',
        quantity: 1,
        unit_price: 38.0,
        subtotal: 38.0,
        product: {
          id: 'prod-003',
          name: 'Cerveza Corona Extra Six Pack',
          price: 38.0,
          current_stock: 8,
          min_stock_alert: 5,
          is_active: true,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
      },
    ],
    delivery: {
      id: 'del-001',
      order_id: 'ord-del-001',
      driver_id: 'driver-01',
      recipient_name: 'Carlos Mendoza',
      recipient_phone: '987654321',
      delivery_address: 'Av. Giráldez 450, Huancayo',
      latitude: -12.0683,
      longitude: -75.2104,
      delivery_notes: 'Pagar con billete de S/ 100 en efectivo',
      status: 'in_transit',
      assigned_at: new Date(Date.now() - 1000 * 60 * 20).toISOString(),
      picked_up_at: new Date(Date.now() - 1000 * 60 * 10).toISOString(),
      created_at: new Date(Date.now() - 1000 * 60 * 25).toISOString(),
      driver: {
        id: 'driver-01',
        full_name: 'Jorge Quispe (Motorizado 01)',
        phone: '954321987',
        role: 'driver',
        is_active: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
    },
    payment: {
      id: 'pay-001',
      order_id: 'ord-del-001',
      payment_method: 'cash',
      amount_paid: 100.0,
      change_given: 16.1,
      status: 'pending',
      paid_at: new Date().toISOString(),
    },
  },
  {
    id: 'ord-del-002',
    order_number: 'ORD-20260912-1043',
    customer_id: null,
    cashier_id: null,
    order_type: 'delivery',
    status: 'preparing',
    subtotal: 52.0,
    tax: 7.93,
    discount: 0,
    delivery_fee: 5.0,
    total: 57.0,
    notes: 'Dejar en recepción del edificio',
    created_at: new Date(Date.now() - 1000 * 60 * 10).toISOString(),
    updated_at: new Date(Date.now() - 1000 * 60 * 5).toISOString(),
    items: [
      {
        id: 'item-003',
        order_id: 'ord-del-002',
        product_id: 'prod-004',
        quantity: 1,
        unit_price: 42.0,
        subtotal: 42.0,
        product: {
          id: 'prod-004',
          name: 'Cerveza Stella Artois Six Pack',
          price: 42.0,
          current_stock: 4,
          min_stock_alert: 5,
          is_active: true,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
      },
      {
        id: 'item-004',
        order_id: 'ord-del-002',
        product_id: 'prod-015',
        quantity: 1,
        unit_price: 10.0,
        subtotal: 10.0,
        product: {
          id: 'prod-015',
          name: 'Doritos Mega Queso 180g',
          price: 10.0,
          current_stock: 2,
          min_stock_alert: 8,
          is_active: true,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
      },
    ],
    delivery: {
      id: 'del-002',
      order_id: 'ord-del-002',
      driver_id: null,
      recipient_name: 'María Fernández',
      recipient_phone: '978112233',
      delivery_address: 'Jr. Puno 320, El Tambo',
      latitude: -12.0594,
      longitude: -75.2215,
      delivery_notes: 'Pago con Yape al recibir',
      status: 'preparing',
      created_at: new Date(Date.now() - 1000 * 60 * 10).toISOString(),
    },
    payment: {
      id: 'pay-002',
      order_id: 'ord-del-002',
      payment_method: 'yape',
      amount_paid: 57.0,
      change_given: 0,
      status: 'pending',
      paid_at: new Date().toISOString(),
    },
  },
];

export function createOnlineDeliveryOrder(
  params: CreateDeliveryOrderParams
): DeliveryOrderResult {
  const timestamp = new Date();
  const dateStr = timestamp.toISOString().slice(0, 10).replace(/-/g, '');
  const randomSuffix = Math.floor(1000 + Math.random() * 9000);
  const orderNumber = `ORD-${dateStr}-${randomSuffix}`;
  const orderId = `ord-del-${Date.now()}`;
  const deliveryId = `del-${Date.now()}`;

  const subtotal = params.items.reduce((acc, ci) => acc + ci.product.price * ci.quantity, 0);
  const deliveryFee = params.deliveryFee || 5.0;
  const total = subtotal + deliveryFee;
  const tax = subtotal * (0.18 / 1.18);

  const orderItems: OrderItem[] = params.items.map((ci, idx) => ({
    id: `item-${Date.now()}-${idx}`,
    order_id: orderId,
    product_id: ci.product.id,
    quantity: ci.quantity,
    unit_price: ci.product.price,
    subtotal: ci.product.price * ci.quantity,
    product: ci.product,
  }));

  const delivery: Delivery = {
    id: deliveryId,
    order_id: orderId,
    driver_id: null,
    recipient_name: params.recipientName,
    recipient_phone: params.recipientPhone,
    delivery_address: `${params.deliveryAddress}, ${params.district}`,
    latitude: params.latitude || -12.0683,
    longitude: params.longitude || -75.2104,
    delivery_notes: params.deliveryNotes || undefined,
    status: 'pending',
    created_at: timestamp.toISOString(),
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
    notes: params.deliveryNotes || null,
    created_at: timestamp.toISOString(),
    updated_at: timestamp.toISOString(),
    items: orderItems,
    delivery,
    payment: {
      id: `pay-${Date.now()}`,
      order_id: orderId,
      payment_method: params.paymentMethod,
      amount_paid: params.amountToPayWith || total,
      change_given: params.amountToPayWith ? Math.max(0, params.amountToPayWith - total) : 0,
      status: 'pending',
      paid_at: timestamp.toISOString(),
    },
  };

  return {
    success: true,
    order,
    delivery,
    orderNumber,
  };
}
