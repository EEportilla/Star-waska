import { CartItem, PaymentMethod, ReceiptType } from '@/types';
import { createClient } from '@/lib/supabase/client';

export interface ProcessSaleParams {
  cashierId?: string;
  cashierName: string;
  customerName?: string;
  customerDoc?: string;
  items: CartItem[];
  paymentMethod: PaymentMethod;
  amountPaid: number;
  receiptType: ReceiptType;
}

export interface SaleResult {
  success: boolean;
  error?: string;
  orderId: string;
  orderNumber: string;
  receiptNumber: string;
  subtotal: number;
  total: number;
  amountPaid: number;
  changeGiven: number;
  paymentMethod: PaymentMethod;
  receiptType: ReceiptType;
  customerName: string;
  customerDoc?: string;
  cashierName: string;
  issuedAt: string;
  items: {
    productId: string;
    productName: string;
    quantity: number;
    unitPrice: number;
    subtotal: number;
  }[];
}

interface RpcSaleItemSnapshot {
  product_id: string;
  product_name: string;
  quantity: number;
  unit_price: number;
  subtotal: number;
}

function buildFailedSaleResult(params: ProcessSaleParams, errorMessage: string): SaleResult {
  return {
    success: false,
    error: errorMessage,
    orderId: '',
    orderNumber: '',
    receiptNumber: '',
    subtotal: 0,
    total: 0,
    amountPaid: params.amountPaid,
    changeGiven: 0,
    paymentMethod: params.paymentMethod,
    receiptType: params.receiptType,
    customerName: params.customerName || 'Cliente Mostrador',
    customerDoc: params.customerDoc,
    cashierName: params.cashierName,
    issuedAt: new Date().toISOString(),
    items: [],
  };
}

/**
 * Real-time transaction executing atomic sales via Supabase PL/pgSQL process_pos_sale RPC.
 * Never fakes a local sale when the database rejects or fails the transaction.
 */
export async function processSupabaseSale(params: ProcessSaleParams): Promise<SaleResult> {
  const supabase = createClient();

  if (!params.items || params.items.length === 0) {
    return buildFailedSaleResult(params, 'El carrito de venta está vacío.');
  }

  const formattedItems = params.items.map((item) => ({
    product_id: item.product.id,
    quantity: item.quantity,
    unit_price: item.product.price,
    unit_type: item.unit_type === 'case' ? 'case' : 'unit',
  }));

  try {
    const rpcCall = supabase.rpc('process_pos_sale', {
      p_cashier_id: null,
      p_customer_name: params.customerName || 'Cliente Mostrador',
      p_customer_doc: params.customerDoc || null,
      p_items: formattedItems,
      p_payment_method: params.paymentMethod,
      p_amount_paid: params.amountPaid,
      p_receipt_type: params.receiptType,
    });

    const timeout = new Promise<never>((_, reject) =>
      setTimeout(
        () =>
          reject(
            new Error(
              'Tiempo de espera agotado al registrar la venta (10s). Verifica la conexión.'
            )
          ),
        10000
      )
    );

    const { data, error } = await Promise.race([rpcCall, timeout]);

    if (error || !data) {
      return buildFailedSaleResult(
        params,
        error?.message || 'No se pudo registrar la venta en la base de datos.'
      );
    }

    const serverItems: RpcSaleItemSnapshot[] = Array.isArray(data.items) ? data.items : [];
    const mappedItems =
      serverItems.length > 0
        ? serverItems.map((i) => ({
            productId: i.product_id,
            productName: i.product_name,
            quantity: Number(i.quantity),
            unitPrice: Number(i.unit_price),
            subtotal: Number(i.subtotal),
          }))
        : params.items.map((i) => ({
            productId: i.product.id,
            productName: i.product.name,
            quantity: i.quantity,
            unitPrice: i.product.price,
            subtotal: Number((i.product.price * i.quantity).toFixed(2)),
          }));

    return {
      success: true,
      orderId: data.order_id,
      orderNumber: data.order_number,
      receiptNumber: data.receipt_number,
      subtotal: Number(data.subtotal ?? data.total),
      total: Number(data.total),
      amountPaid: params.amountPaid,
      changeGiven: Number(data.change_given ?? 0),
      paymentMethod: params.paymentMethod,
      receiptType: params.receiptType,
      customerName: params.customerName || 'Cliente Mostrador',
      customerDoc: params.customerDoc,
      cashierName: params.cashierName,
      issuedAt: new Date().toISOString(),
      items: mappedItems,
    };
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : 'Error de conexión al procesar la venta POS.';
    return buildFailedSaleResult(params, message);
  }
}

export interface CancelPosOrderResult {
  success: boolean;
  orderNumber?: string;
  itemsRestored?: number;
  unitsRestored?: number;
  error?: string;
}

/**
 * Anula una venta POS (solo admin) revirtiendo stock y registrando retorno en inventory_kardex de forma atómica.
 */
export async function cancelPosOrder(
  orderId: string,
  reason: string
): Promise<CancelPosOrderResult> {
  const cleanReason = reason.trim();
  if (!orderId) {
    return { success: false, error: 'Identificador de venta inválido.' };
  }
  if (cleanReason.length < 5) {
    return {
      success: false,
      error: 'Ingresa un motivo de anulación de al menos 5 caracteres.',
    };
  }

  const supabase = createClient();

  try {
    const { data, error } = await supabase.rpc('cancel_pos_order', {
      p_order_id: orderId,
      p_reason: cleanReason,
    });

    if (error || !data) {
      return {
        success: false,
        error: error?.message || 'No se pudo anular la venta en este momento.',
      };
    }

    const obj = data as Record<string, unknown>;
    return {
      success: true,
      orderNumber: typeof obj.order_number === 'string' ? obj.order_number : undefined,
      itemsRestored: Number(obj.items_restored) || 0,
      unitsRestored: Number(obj.units_restored) || 0,
    };
  } catch {
    return {
      success: false,
      error: 'Error de conexión al intentar anular la venta.',
    };
  }
}
