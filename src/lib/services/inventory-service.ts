import { InventoryKardex, Product } from '@/types';
import { INITIAL_PRODUCTS } from '@/lib/data/mock-data';

export const INITIAL_KARDEX: InventoryKardex[] = [
  {
    id: 'kdx-001',
    product_id: 'prod-001',
    movement_type: 'restock',
    quantity: 48,
    previous_stock: 0,
    final_stock: 48,
    notes: 'Ingreso inicial por compra de lote a distribuidor Backus',
    created_by: 'Administrador General',
    created_at: new Date(Date.now() - 86400000 * 3).toISOString(),
  },
  {
    id: 'kdx-002',
    product_id: 'prod-002',
    movement_type: 'restock',
    quantity: 36,
    previous_stock: 0,
    final_stock: 36,
    notes: 'Ingreso inicial por compra de lote',
    created_by: 'Administrador General',
    created_at: new Date(Date.now() - 86400000 * 3).toISOString(),
  },
  {
    id: 'kdx-003',
    product_id: 'prod-005',
    movement_type: 'restock',
    quantity: 24,
    previous_stock: 0,
    final_stock: 24,
    notes: 'Ingreso inicial de licores Tabernero',
    created_by: 'Administrador General',
    created_at: new Date(Date.now() - 86400000 * 2).toISOString(),
  },
  {
    id: 'kdx-004',
    product_id: 'prod-001',
    movement_type: 'sale_pos',
    quantity: -2,
    previous_stock: 48,
    final_stock: 46,
    notes: 'Venta rápida en mostrador POS',
    created_by: 'Cajero 01',
    created_at: new Date(Date.now() - 3600000 * 4).toISOString(),
  },
];

export interface RecordMovementParams {
  productId: string;
  movementType: 'restock' | 'adjustment' | 'sale_pos' | 'sale_delivery' | 'cancellation';
  quantityDelta: number; // positive for entry, negative for exit
  notes: string;
  userName?: string;
}

export function recordKardexMovement(
  currentProduct: Product,
  params: RecordMovementParams
): { updatedProduct: Product; kardexEntry: InventoryKardex } {
  const previousStock = currentProduct.current_stock;
  const finalStock = Math.max(0, previousStock + params.quantityDelta);

  const updatedProduct: Product = {
    ...currentProduct,
    current_stock: finalStock,
    updated_at: new Date().toISOString(),
  };

  const kardexEntry: InventoryKardex = {
    id: `kdx-${Date.now()}`,
    product_id: currentProduct.id,
    movement_type: params.movementType,
    quantity: params.quantityDelta,
    previous_stock: previousStock,
    final_stock: finalStock,
    notes: params.notes || 'Movimiento de inventario',
    created_by: params.userName || 'Administrador',
    created_at: new Date().toISOString(),
    product: updatedProduct,
  };

  return { updatedProduct, kardexEntry };
}
