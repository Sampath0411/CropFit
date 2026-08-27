import { supabase } from './supabase'
import { PRODUCTS_FALLBACK } from './products-fallback'
import type { ProductRecord } from './types'

export type ProductSource = 'supabase' | 'fallback'

let cache: { products: ProductRecord[]; source: ProductSource } | null = null

/**
 * Products from Supabase when reachable; otherwise the bundled copy.
 * A missing DB must never break the demo — that's why this exists.
 */
export async function loadProducts(): Promise<{ products: ProductRecord[]; source: ProductSource }> {
  if (cache) return cache

  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
  if (!url || !key) {
    cache = { products: PRODUCTS_FALLBACK, source: 'fallback' }
    return cache
  }

  try {
    const { data, error } = await supabase.from('products').select('*')
    if (error || !data || data.length === 0) throw new Error(error?.message ?? 'empty table')
    cache = { products: data as ProductRecord[], source: 'supabase' }
  } catch {
    console.warn('[cropfit] Supabase products unavailable — using bundled fallback')
    cache = { products: PRODUCTS_FALLBACK, source: 'fallback' }
  }
  return cache
}
