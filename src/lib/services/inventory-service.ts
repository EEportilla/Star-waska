import { createClient } from '@/lib/supabase/client';
import { InventoryKardex, Product } from '@/types';
import { attachProductPricing } from '@/lib/pricing';

export interface RecordMovementParams {
  productId: string;
  movementType: 'restock' | 'adjustment';
  quantityDelta: number; // positivo para ingresos, negativo para egresos
  notes: string;
}

export interface RecordMovementResult {
  success: boolean;
  error?: string;
  updatedProduct?: Product;
  kardexEntry?: InventoryKardex;
}

export interface SaveProductResult {
  success: boolean;
  error?: string;
  product?: Product;
}

const KARDEX_SELECT_COLUMNS =
  'id, product_id, order_id, movement_type, quantity, previous_stock, final_stock, notes, created_by, created_at, product:products(id, name, barcode, price, current_stock, min_stock_alert, is_active)';

const PRODUCT_SELECT_COLUMNS =
  'id, category_id, name, barcode, case_barcode, description, price, cost_price, units_per_case, case_price, tier_price_3_plus, current_stock, min_stock_alert, image_url, is_active, created_at, updated_at';

function mapDbProduct(row: Record<string, unknown>): Product {
  const unitPrice = Number(row.price);
  const rawCost = row.cost_price;
  const rawCasePrice = row.case_price;
  const rawTier3 = row.tier_price_3_plus;
  const rawUnitsPerCase = row.units_per_case;
  return attachProductPricing({
    ...row,
    price: unitPrice,
    cost_price: rawCost !== null && rawCost !== undefined ? Number(rawCost) : undefined,
    units_per_case:
      rawUnitsPerCase !== null && rawUnitsPerCase !== undefined
        ? Math.max(1, Math.floor(Number(rawUnitsPerCase)))
        : 12,
    case_price:
      rawCasePrice !== null && rawCasePrice !== undefined && Number(rawCasePrice) > 0
        ? Number(rawCasePrice)
        : null,
    tier_price_3_plus:
      rawTier3 !== null && rawTier3 !== undefined && Number(rawTier3) > 0
        ? Number(rawTier3)
        : null,
    case_barcode: typeof row.case_barcode === 'string' ? row.case_barcode : null,
  } as Product);
}

/**
 * Consulta movimientos reales del Kardex desde Supabase con límite para controlar Egress.
 * Nunca inyecta registros mock cuando la tabla está vacía.
 */
export async function getKardexEntries(productId?: string, limit = 100): Promise<InventoryKardex[]> {
  try {
    const supabase = createClient();
    let query = supabase
      .from('inventory_kardex')
      .select(KARDEX_SELECT_COLUMNS)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (productId) {
      query = query.eq('product_id', productId);
    }

    const timeout = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('Tiempo de espera agotado al consultar Kardex.')), 6000)
    );

    const { data, error } = await Promise.race([query, timeout]);

    if (error || !data) {
      console.warn('Error al consultar Kardex en Supabase:', error?.message);
      return [];
    }

    return data as unknown as InventoryKardex[];
  } catch (err) {
    console.warn('Error al consultar Kardex en Supabase:', err);
    return [];
  }
}

/**
 * Registra un movimiento de Kardex y actualiza el stock atómicamente vía RPC record_kardex_movement.
 * Previene lost updates (FOR UPDATE) y nunca silencia errores de base de datos.
 */
export async function recordKardexMovement(
  currentProduct: Product,
  params: RecordMovementParams
): Promise<RecordMovementResult> {
  try {
    const supabase = createClient();

    const rpcCall = supabase.rpc('record_kardex_movement', {
      p_product_id: params.productId,
      p_movement_type: params.movementType,
      p_quantity_delta: params.quantityDelta,
      p_notes: params.notes?.trim() || null,
    });

    const timeout = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('Tiempo de espera agotado al registrar movimiento en Kardex (10s).')), 10000)
    );

    const { data, error } = await Promise.race([rpcCall, timeout]);

    if (error || !data) {
      return {
        success: false,
        error: error?.message || 'No se pudo registrar el movimiento en el Kardex.',
      };
    }

    const updatedProduct: Product = {
      ...currentProduct,
      current_stock: Number(data.final_stock),
      updated_at: String(data.created_at || new Date().toISOString()),
    };

    const kardexEntry: InventoryKardex = {
      id: String(data.id),
      product_id: String(data.product_id),
      movement_type: data.movement_type,
      quantity: Number(data.quantity),
      previous_stock: Number(data.previous_stock),
      final_stock: Number(data.final_stock),
      notes: String(data.notes || 'Movimiento de inventario'),
      created_by: data.created_by ? String(data.created_by) : null,
      created_at: String(data.created_at || new Date().toISOString()),
      product: updatedProduct,
    };

    return {
      success: true,
      updatedProduct,
      kardexEntry,
    };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Error de conexión al registrar movimiento en Kardex.',
    };
  }
}

/**
 * Crea o actualiza un producto real en PostgreSQL.
 * Al editar no sobrescribe current_stock (los cambios de stock se auditan vía record_kardex_movement).
 * Al crear con stock inicial > 0, crea el producto con stock 0 y registra la reposición inicial en Kardex atómicamente.
 */
export async function saveProductToDb(productData: Partial<Product>): Promise<SaveProductResult> {
  const supabase = createClient();
  const cleanName = productData.name?.trim();

  if (!cleanName) {
    return { success: false, error: 'El nombre del producto es obligatorio.' };
  }

  const cleanUnitsPerCase = Math.max(1, Math.floor(Number(productData.units_per_case ?? 12)));
  const cleanCasePrice =
    productData.case_price !== null &&
    productData.case_price !== undefined &&
    Number(productData.case_price) > 0
      ? Number(Number(productData.case_price).toFixed(2))
      : null;
  const cleanTier3Price =
    cleanCasePrice !== null &&
    productData.tier_price_3_plus !== null &&
    productData.tier_price_3_plus !== undefined &&
    Number(productData.tier_price_3_plus) > 0
      ? Number(Number(productData.tier_price_3_plus).toFixed(2))
      : null;
  const cleanCaseBarcode = productData.case_barcode?.trim() || null;

  try {
    if (productData.id && !productData.id.startsWith('prod-')) {
      const { data, error } = await supabase
        .from('products')
        .update({
          name: cleanName,
          category_id: productData.category_id || null,
          barcode: productData.barcode?.trim() || null,
          case_barcode: cleanCaseBarcode,
          description: productData.description?.trim() || null,
          price: Number(productData.price ?? 0),
          cost_price: Number(productData.cost_price ?? 0),
          units_per_case: cleanUnitsPerCase,
          case_price: cleanCasePrice,
          tier_price_3_plus: cleanTier3Price,
          min_stock_alert: Number(productData.min_stock_alert ?? 5),
          image_url: productData.image_url?.trim() || null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', productData.id)
        .select(PRODUCT_SELECT_COLUMNS)
        .single();

      if (error || !data) {
        return {
          success: false,
          error: error?.message || 'No se pudo actualizar el producto en la base de datos.',
        };
      }

      return {
        success: true,
        product: mapDbProduct(data as unknown as Record<string, unknown>),
      };
    }

    // Creación de nuevo producto: insertar con stock 0 y registrar el stock inicial en Kardex
    const initialStock = Math.max(0, Math.floor(Number(productData.current_stock ?? 0)));

    const { data, error } = await supabase
      .from('products')
      .insert({
        name: cleanName,
        category_id: productData.category_id || null,
        barcode: productData.barcode?.trim() || null,
        case_barcode: cleanCaseBarcode,
        description: productData.description?.trim() || null,
        price: Number(productData.price ?? 0),
        cost_price: Number(productData.cost_price ?? 0),
        units_per_case: cleanUnitsPerCase,
        case_price: cleanCasePrice,
        tier_price_3_plus: cleanTier3Price,
        current_stock: 0,
        min_stock_alert: Number(productData.min_stock_alert ?? 5),
        image_url: productData.image_url?.trim() || null,
        is_active: true,
      })
      .select(PRODUCT_SELECT_COLUMNS)
      .single();

    if (error || !data) {
      return {
        success: false,
        error: error?.message || 'No se pudo registrar el producto en la base de datos.',
      };
    }

    let createdProduct = mapDbProduct(data as unknown as Record<string, unknown>);

    if (initialStock > 0) {
      const kardexResult = await recordKardexMovement(createdProduct, {
        productId: createdProduct.id,
        movementType: 'restock',
        quantityDelta: initialStock,
        notes: 'Inventario inicial al registrar producto',
      });

      if (!kardexResult.success || !kardexResult.updatedProduct) {
        return {
          success: false,
          error:
            kardexResult.error ||
            'Producto creado, pero falló el registro del stock inicial en el Kardex.',
          product: createdProduct,
        };
      }
      createdProduct = kardexResult.updatedProduct;
    }

    return {
      success: true,
      product: createdProduct,
    };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Error inesperado al guardar el producto.',
    };
  }
}
