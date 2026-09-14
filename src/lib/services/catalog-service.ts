import { createClient } from '@/lib/supabase/client';
import { Product, Category } from '@/types';

/**
 * Service to fetch categories strictly from Supabase DB
 */
export async function getCategories(): Promise<Category[]> {
  const supabase = createClient();
  try {
    const { data, error } = await supabase
      .from('categories')
      .select('*')
      .eq('is_active', true)
      .order('display_order', { ascending: true });

    if (error) {
      console.error('Error al consultar categorías en Supabase:', error.message);
      return [];
    }

    return (data || []) as Category[];
  } catch (err) {
    console.error('Error conectando a Supabase para categorías:', err);
    return [];
  }
}

/**
 * Service to fetch products strictly from Supabase DB
 */
export async function getProducts(): Promise<Product[]> {
  const supabase = createClient();
  try {
    const { data, error } = await supabase
      .from('products')
      .select('*')
      .eq('is_active', true)
      .order('name', { ascending: true });

    if (error) {
      console.error('Error al consultar productos en Supabase:', error.message);
      return [];
    }

    // Map DB fields strictly from Supabase
    return (data || []).map((p) => ({
      ...p,
      price: Number(p.price),
      cost_price: p.cost_price ? Number(p.cost_price) : undefined,
      case_price: Number((Number(p.price) * 10.5).toFixed(2)),
      units_per_case: 12,
    })) as Product[];
  } catch (err) {
    console.error('Error conectando a Supabase para productos:', err);
    return [];
  }
}
