import { createClient } from '@/lib/supabase/client';
import { Product, Category } from '@/types';
import { INITIAL_PRODUCTS, INITIAL_CATEGORIES } from '@/lib/data/mock-data';
import { attachProductPricing } from '@/lib/pricing';

const CATEGORY_COLUMNS =
  'id, name, slug, icon, display_order, is_active, created_at';
const PUBLIC_PRODUCT_COLUMNS =
  'id, category_id, name, barcode, case_barcode, description, price, units_per_case, case_price, tier_price_3_plus, current_stock, min_stock_alert, image_url, is_active, created_at, updated_at';
const ADMIN_PRODUCT_COLUMNS =
  'id, category_id, name, barcode, case_barcode, description, price, cost_price, units_per_case, case_price, tier_price_3_plus, current_stock, min_stock_alert, image_url, is_active, created_at, updated_at';

interface RawProductRow {
  id: string;
  category_id?: string | null;
  name: string;
  barcode?: string | null;
  case_barcode?: string | null;
  description?: string | null;
  price: number | string;
  cost_price?: number | string | null;
  units_per_case?: number | string | null;
  case_price?: number | string | null;
  tier_price_3_plus?: number | string | null;
  current_stock: number;
  min_stock_alert: number;
  image_url?: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface GetCategoriesOptions {
  allowMockFallback?: boolean;
  limit?: number;
}

export interface GetProductsOptions {
  includeCost?: boolean;
  includeInactive?: boolean;
  allowMockFallback?: boolean;
  limit?: number;
}

/**
 * Service to fetch categories with explicit columns and bounded query
 */
export async function getCategories(options: GetCategoriesOptions = {}): Promise<Category[]> {
  const { allowMockFallback = true, limit = 50 } = options;
  try {
    const supabase = createClient();
    const query = supabase
      .from('categories')
      .select(CATEGORY_COLUMNS)
      .eq('is_active', true)
      .order('display_order', { ascending: true })
      .limit(limit);

    const timeout = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('Timeout de red al consultar categorías')), 4000)
    );

    const { data, error } = await Promise.race([query, timeout]);

    if (error || !data) {
      return allowMockFallback ? INITIAL_CATEGORIES : [];
    }

    if (data.length === 0) {
      return allowMockFallback ? INITIAL_CATEGORIES : [];
    }

    return data as Category[];
  } catch (err) {
    console.warn('Error al consultar categorías en Supabase:', err);
    return allowMockFallback ? INITIAL_CATEGORIES : [];
  }
}

function getFallbackProducts(includeCost: boolean): Product[] {
  if (includeCost) return INITIAL_PRODUCTS;
  return INITIAL_PRODUCTS.map(({ cost_price: _omitted, ...publicProduct }) => publicProduct);
}

/**
 * Service to fetch products. Excludes confidential cost_price by default (public storefront safe).
 */
export async function getProducts(options: GetProductsOptions = {}): Promise<Product[]> {
  const {
    includeCost = false,
    includeInactive = false,
    allowMockFallback = true,
    limit = 200,
  } = options;

  try {
    const supabase = createClient();
    const selectColumns: string = includeCost ? ADMIN_PRODUCT_COLUMNS : PUBLIC_PRODUCT_COLUMNS;
    let queryBuilder = supabase
      .from('products')
      .select(selectColumns)
      .order('name', { ascending: true })
      .limit(limit);

    if (!includeInactive) {
      queryBuilder = queryBuilder.eq('is_active', true);
    }

    const timeout = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('Timeout de red al consultar productos')), 4000)
    );

    const { data, error } = await Promise.race([queryBuilder, timeout]);

    if (error || !data || data.length === 0) {
      return allowMockFallback ? getFallbackProducts(includeCost) : [];
    }

    const rows = data as unknown as RawProductRow[];

    return rows.map((p) => {
      const unitPrice = Number(p.price);
      const rawCost = p.cost_price;
      const rawCasePrice = p.case_price;
      const rawTier3 = p.tier_price_3_plus;
      const rawUnitsPerCase = p.units_per_case;
      return attachProductPricing({
        ...p,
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
        case_barcode: p.case_barcode ?? null,
      } as Product);
    });
  } catch (err) {
    console.warn('Error al consultar productos en Supabase:', err);
    return allowMockFallback ? getFallbackProducts(includeCost) : [];
  }
}
