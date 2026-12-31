import { createClient } from '@/lib/supabase/client';
import type { ActiveCashShiftSummary, CashShiftRecord } from '@/types';

export interface ActiveShiftResponse {
  hasOpenShift: boolean;
  shift: ActiveCashShiftSummary | null;
  error?: string;
}

export interface OpenShiftResult {
  success: boolean;
  shiftId?: string;
  error?: string;
}

export interface CloseShiftResult {
  success: boolean;
  summary?: {
    id: string;
    expectedCash: number;
    countedCash: number;
    cashDifference: number;
    salesTotal: number;
    ordersCount: number;
    closedAt: string;
  };
  error?: string;
}

function toNumber(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function mapActiveShift(raw: Record<string, unknown>): ActiveCashShiftSummary {
  return {
    id: String(raw.id || ''),
    cashier_id: String(raw.cashier_id || ''),
    status: 'open',
    opened_at: String(raw.opened_at || ''),
    opening_cash: toNumber(raw.opening_cash),
    opening_notes: typeof raw.opening_notes === 'string' ? raw.opening_notes : null,
    sales_cash_received: toNumber(raw.sales_cash_received),
    sales_cash_change: toNumber(raw.sales_cash_change),
    sales_cash_net: toNumber(raw.sales_cash_net),
    sales_digital_total: toNumber(raw.sales_digital_total),
    sales_card_total: toNumber(raw.sales_card_total),
    sales_total: toNumber(raw.sales_total),
    orders_count: Math.max(0, Math.floor(toNumber(raw.orders_count))),
    expected_cash: toNumber(raw.expected_cash),
  };
}

/**
 * Consulta el turno abierto actual del cajero/admin autenticado junto con sus totales en vivo desde PostgreSQL.
 */
export async function getActiveCashShift(): Promise<ActiveShiftResponse> {
  const supabase = createClient();

  try {
    const { data, error } = await supabase.rpc('get_active_cash_shift_summary');

    if (error) {
      return {
        hasOpenShift: false,
        shift: null,
        error: error.message || 'No se pudo verificar el estado de caja.',
      };
    }

    const payload = (data || {}) as Record<string, unknown>;
    const hasOpen = payload.has_open_shift === true && payload.shift && typeof payload.shift === 'object';

    if (!hasOpen) {
      return { hasOpenShift: false, shift: null };
    }

    return {
      hasOpenShift: true,
      shift: mapActiveShift(payload.shift as Record<string, unknown>),
    };
  } catch {
    return {
      hasOpenShift: false,
      shift: null,
      error: 'Error de conexión al consultar el turno de caja.',
    };
  }
}

/**
 * Abre un nuevo turno de caja con el fondo inicial de sencillo.
 */
export async function openCashShift(
  openingCash: number,
  notes?: string
): Promise<OpenShiftResult> {
  if (!Number.isFinite(openingCash) || openingCash < 0) {
    return { success: false, error: 'Ingresa un fondo inicial válido (mayor o igual a S/ 0.00).' };
  }

  const supabase = createClient();

  try {
    const { data, error } = await supabase.rpc('open_cash_shift', {
      p_opening_cash: Number(openingCash.toFixed(2)),
      p_notes: notes?.trim() || null,
    });

    if (error) {
      return {
        success: false,
        error: error.message || 'No se pudo abrir el turno de caja.',
      };
    }

    const obj = (data || {}) as Record<string, unknown>;
    return {
      success: true,
      shiftId: typeof obj.id === 'string' ? obj.id : undefined,
    };
  } catch {
    return {
      success: false,
      error: 'Error de conexión al abrir el turno de caja.',
    };
  }
}

/**
 * Cierra el turno de caja de forma atómica en PostgreSQL recalculando efectivo esperado y diferencia.
 */
export async function closeCashShift(
  shiftId: string,
  countedCash: number,
  notes?: string
): Promise<CloseShiftResult> {
  if (!shiftId) {
    return { success: false, error: 'Turno de caja inválido.' };
  }
  if (!Number.isFinite(countedCash) || countedCash < 0) {
    return { success: false, error: 'Ingresa un monto contado válido (mayor o igual a S/ 0.00).' };
  }

  const supabase = createClient();

  try {
    const { data, error } = await supabase.rpc('close_cash_shift', {
      p_shift_id: shiftId,
      p_counted_cash: Number(countedCash.toFixed(2)),
      p_notes: notes?.trim() || null,
    });

    if (error) {
      return {
        success: false,
        error: error.message || 'No se pudo cerrar el turno de caja.',
      };
    }

    const obj = (data || {}) as Record<string, unknown>;
    return {
      success: true,
      summary: {
        id: String(obj.id || shiftId),
        expectedCash: toNumber(obj.expected_cash),
        countedCash: toNumber(obj.counted_cash),
        cashDifference: toNumber(obj.cash_difference),
        salesTotal: toNumber(obj.sales_total),
        ordersCount: Math.max(0, Math.floor(toNumber(obj.orders_count))),
        closedAt: String(obj.closed_at || new Date().toISOString()),
      },
    };
  } catch {
    return {
      success: false,
      error: 'Error de conexión al cerrar el turno de caja.',
    };
  }
}

/**
 * Obtiene el historial reciente de turnos de caja (RLS: admin ve todos, cajero solo los propios).
 */
export async function getCashShiftsHistory(limit = 30): Promise<CashShiftRecord[]> {
  const supabase = createClient();

  try {
    const { data, error } = await supabase
      .from('cash_shifts')
      .select(
        `
        id,
        cashier_id,
        closed_by,
        status,
        opened_at,
        closed_at,
        opening_cash,
        sales_cash_received,
        sales_cash_change,
        sales_cash_net,
        sales_digital_total,
        sales_card_total,
        sales_total,
        orders_count,
        expected_cash,
        counted_cash,
        cash_difference,
        opening_notes,
        closing_notes,
        cashier:profiles!cash_shifts_cashier_id_fkey ( full_name )
      `
      )
      .order('opened_at', { ascending: false })
      .limit(Math.min(Math.max(limit, 1), 100));

    if (error || !Array.isArray(data)) {
      return [];
    }

    return (data as unknown as Array<Record<string, unknown>>).map((row) => {
      const cashierObj =
        row.cashier && typeof row.cashier === 'object'
          ? (row.cashier as Record<string, unknown>)
          : null;
      return {
        id: String(row.id || ''),
        cashier_id: String(row.cashier_id || ''),
        cashier_name:
          typeof cashierObj?.full_name === 'string'
            ? cashierObj.full_name
            : 'Cajero POS',
        closed_by: typeof row.closed_by === 'string' ? row.closed_by : null,
        status: row.status === 'open' ? 'open' : 'closed',
        opened_at: String(row.opened_at || ''),
        closed_at: typeof row.closed_at === 'string' ? row.closed_at : null,
        opening_cash: toNumber(row.opening_cash),
        sales_cash_received: toNumber(row.sales_cash_received),
        sales_cash_change: toNumber(row.sales_cash_change),
        sales_cash_net: toNumber(row.sales_cash_net),
        sales_digital_total: toNumber(row.sales_digital_total),
        sales_card_total: toNumber(row.sales_card_total),
        sales_total: toNumber(row.sales_total),
        orders_count: Math.max(0, Math.floor(toNumber(row.orders_count))),
        expected_cash: toNumber(row.expected_cash),
        counted_cash:
          row.counted_cash !== null && row.counted_cash !== undefined
            ? toNumber(row.counted_cash)
            : null,
        cash_difference:
          row.cash_difference !== null && row.cash_difference !== undefined
            ? toNumber(row.cash_difference)
            : null,
        opening_notes:
          typeof row.opening_notes === 'string' ? row.opening_notes : null,
        closing_notes:
          typeof row.closing_notes === 'string' ? row.closing_notes : null,
      };
    });
  } catch {
    return [];
  }
}
