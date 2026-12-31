export type UserRole = 'admin' | 'cashier' | 'driver' | 'customer';

export type OrderType = 'pos' | 'delivery';

export type OrderStatus = 'pending' | 'preparing' | 'in_transit' | 'delivered' | 'cancelled';

export type PaymentMethod = 'cash' | 'yape' | 'plin' | 'card' | 'bank_transfer' | 'credit_30_days';

export type ReceiptType = 'ticket' | 'boleta' | 'factura';

export type DocumentType = 'dni' | 'ruc';

export interface Profile {
  id: string;
  full_name: string;
  phone?: string | null;
  role: UserRole;
  is_active: boolean;
  can_order?: boolean;
  document_type?: DocumentType | null;
  document_number?: string | null;
  company_name?: string | null;
  business_type?: string | null;
  default_address?: string | null;
  default_district?: string | null;
  credit_enabled?: boolean;
  credit_limit?: number;
  created_at: string;
  updated_at: string;
}

export interface ManagedUser {
  id: string;
  email: string;
  full_name: string;
  phone: string | null;
  role: UserRole;
  is_active: boolean;
  can_order: boolean;
  document_type: DocumentType | null;
  document_number: string | null;
  company_name: string | null;
  business_type: string | null;
  default_address: string | null;
  default_district: string | null;
  credit_enabled: boolean;
  credit_limit: number;
  created_at: string;
  updated_at: string;
  last_sign_in_at: string | null;
}

export interface StoreSettings {
  id: number;
  business_name: string;
  business_tagline: string;
  legal_name: string;
  ruc: string;
  phone: string;
  whatsapp: string;
  address: string;
  city: string;
  opening_hours: string;
  store_lat: number;
  store_lng: number;
  free_delivery_min_amount: number;
  require_client_approval: boolean;
  updated_at?: string;
}

export interface DeliveryZone {
  id: string;
  name: string;
  fee: number;
  min_order_amount: number;
  estimated_minutes: number;
  center_lat: number;
  center_lng: number;
  display_order: number;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  icon?: string | null;
  display_order: number;
  is_active: boolean;
  created_at: string;
}

export interface Product {
  id: string;
  category_id?: string | null;
  name: string;
  barcode?: string | null;
  description?: string | null;
  price: number; // Precio minorista unitario
  case_price?: number | null; // Precio mayorista por caja/fardo (null = solo venta por unidad)
  units_per_case?: number; // Unidades por caja (ej: 6, 12, 24)
  wholesale_min_qty?: number; // Mínimo para precio mayorista
  tier_price_3_plus?: number | null; // Precio mayorista volumen 3+ cajas (opcional)
  case_barcode?: string | null; // Código de barras de la caja cerrada (opcional)
  cost_price?: number;
  current_stock: number;
  min_stock_alert: number;
  image_url?: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  category?: Category;
}

export interface OrderItem {
  id: string;
  order_id: string;
  product_id: string;
  quantity: number;
  unit_type?: 'unit' | 'case';
  unit_price: number;
  subtotal: number;
  product?: Product;
}

export interface Order {
  id: string;
  order_number: string;
  customer_id?: string | null;
  cashier_id?: string | null;
  order_type: OrderType;
  status: OrderStatus;
  subtotal: number;
  tax: number;
  discount: number;
  delivery_fee: number;
  total: number;
  notes?: string | null;
  company_name?: string | null;
  company_ruc?: string | null;
  created_at: string;
  updated_at: string;
  items?: OrderItem[];
  payment?: Payment;
  delivery?: Delivery;
  customer?: Profile;
  cashier?: Profile;
}

export interface Payment {
  id: string;
  order_id: string;
  payment_method: PaymentMethod;
  amount_paid: number;
  change_given: number;
  transaction_reference?: string | null;
  status: 'completed' | 'pending' | 'failed' | 'refunded';
  paid_at: string;
}

export interface Delivery {
  id: string;
  order_id: string;
  driver_id?: string | null;
  recipient_name: string;
  recipient_phone: string;
  delivery_address: string;
  latitude?: number | null;
  longitude?: number | null;
  driver_lat?: number | null;
  driver_lng?: number | null;
  driver_location_updated_at?: string | null;
  delivery_notes?: string | null;
  status: OrderStatus;
  assigned_at?: string | null;
  picked_up_at?: string | null;
  delivered_at?: string | null;
  created_at: string;
  driver?: Profile;
}

export interface PublicOrderTracking {
  order_number: string;
  status: OrderStatus;
  subtotal: number;
  delivery_fee: number;
  total: number;
  created_at: string;
  assigned_at: string | null;
  picked_up_at: string | null;
  delivered_at: string | null;
  recipient_first_name: string;
  delivery_address: string;
  destination_lat: number | null;
  destination_lng: number | null;
  driver_first_name: string | null;
  driver_lat: number | null;
  driver_lng: number | null;
  driver_location_updated_at: string | null;
  payment_method: PaymentMethod;
  payment_status: 'completed' | 'pending' | 'failed';
  items: Array<{
    product_name: string;
    quantity: number;
    subtotal: number;
  }>;
  store: {
    business_name: string;
    address: string;
    city: string;
    whatsapp: string;
    phone: string;
    store_lat: number;
    store_lng: number;
  };
}

export interface InventoryKardex {
  id: string;
  product_id: string;
  order_id?: string | null;
  movement_type: 'sale_pos' | 'sale_delivery' | 'restock' | 'adjustment' | 'cancellation';
  quantity: number;
  previous_stock: number;
  final_stock: number;
  notes?: string | null;
  created_by?: string | null;
  created_at: string;
  product?: Product;
}

export interface CartItem {
  product: Product;
  quantity: number;
  unit_type?: 'unit' | 'case';
}

export type CashShiftStatus = 'open' | 'closed';

export interface ActiveCashShiftSummary {
  id: string;
  cashier_id: string;
  status: 'open';
  opened_at: string;
  opening_cash: number;
  opening_notes: string | null;
  sales_cash_received: number;
  sales_cash_change: number;
  sales_cash_net: number;
  sales_digital_total: number;
  sales_card_total: number;
  sales_total: number;
  orders_count: number;
  expected_cash: number;
}

export interface CashShiftRecord {
  id: string;
  cashier_id: string;
  cashier_name: string;
  closed_by: string | null;
  status: CashShiftStatus;
  opened_at: string;
  closed_at: string | null;
  opening_cash: number;
  sales_cash_received: number;
  sales_cash_change: number;
  sales_cash_net: number;
  sales_digital_total: number;
  sales_card_total: number;
  sales_total: number;
  orders_count: number;
  expected_cash: number;
  counted_cash: number | null;
  cash_difference: number | null;
  opening_notes: string | null;
  closing_notes: string | null;
}
