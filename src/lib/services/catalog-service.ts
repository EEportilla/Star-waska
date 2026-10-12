import { createClient } from '@/lib/supabase/client';
import { Product, Category } from '@/types';
import { INITIAL_PRODUCTS, INITIAL_CATEGORIES } from '@/lib/data/mock-data';

/**
 * Service to fetch categories with resilient fallback and fast timeout
 */
export async function getCategories(): Promise<Category[]> {
  try {
    const supabase = createClient();
    const query = supabase
      .from('categories')
      .select('*')
      .eq('is_active', true)
      .order('display_order', { ascending: true });

    const timeout = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('Timeout de red (1500ms) al consultar categorías')), 1500)
    );

    const { data, error } = await Promise.race([query, timeout]);

    if (error || !data || data.length === 0) {
      return INITIAL_CATEGORIES;
    }

    return data as Category[];
  } catch (err) {
    console.warn('Conexión remota a Supabase lenta o no disponible. Usando catálogo local de categorías:', err);
    return INITIAL_CATEGORIES;
  }
}

/**
 * Service to fetch products with resilient fallback and fast timeout
 */
export async function getProducts(): Promise<Product[]> {
  try {
    const supabase = createClient();
    const query = supabase
      .from('products')
      .select('*')
      .eq('is_active', true)
      .order('name', { ascending: true });

    const timeout = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('Timeout de red (1500ms) al consultar productos')), 1500)
    );

    const { data, error } = await Promise.race([query, timeout]);

    if (error || !data || data.length === 0) {
      return INITIAL_PRODUCTS;
    }

    // Map DB fields from Supabase
    return (data || []).map((p: any) => ({
      ...p,
      price: Number(p.price),
      cost_price: p.cost_price ? Number(p.cost_price) : undefined,
      case_price: Number((Number(p.price) * 10.5).toFixed(2)),
      units_per_case: 12,
    })) as Product[];
  } catch (err) {
    console.warn('Conexión remota a Supabase lenta o no disponible. Usando catálogo local de productos:', err);
    return INITIAL_PRODUCTS;
  }
}
