// Persistence: Supabase when configured, local queue otherwise.
// The demo must never block on a missing DB — records land locally and can be
// flushed to the cloud later.

import { supabase } from './supabase'

const QUEUE_KEY = 'cropfit.queue'

export const isDbConfigured = () =>
  Boolean(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY)

function enqueue(table: string, row: unknown) {
  try {
    const q = JSON.parse(localStorage.getItem(QUEUE_KEY) ?? '[]')
    q.push({ table, row })
    localStorage.setItem(QUEUE_KEY, JSON.stringify(q))
  } catch {
    // private-mode browsers — session-only demo is fine
  }
}

export function queuedCount(): number {
  try {
    return (JSON.parse(localStorage.getItem(QUEUE_KEY) ?? '[]') as unknown[]).length
  } catch {
    return 0
  }
}

/** Best-effort insert; falls back to the local queue. Never throws. */
export async function saveRecord(table: string, row: Record<string, unknown>): Promise<void> {
  if (!isDbConfigured()) return enqueue(table, row)
  try {
    const { error } = await supabase.from(table).insert(row)
    if (error) throw error
  } catch (e) {
    console.warn(`[cropfit] ${table} insert failed — queued locally`, e)
    enqueue(table, row)
  }
}

export async function flushQueue(): Promise<number> {
  let q: Array<{ table: string; row: Record<string, unknown> }> = []
  try {
    q = JSON.parse(localStorage.getItem(QUEUE_KEY) ?? '[]')
  } catch {
    return 0
  }
  if (!q.length || !isDbConfigured()) return 0

  const remaining: typeof q = []
  for (const item of q) {
    try {
      const { error } = await supabase.from(item.table).insert(item.row)
      if (error) remaining.push(item)
    } catch {
      remaining.push(item)
    }
  }
  localStorage.setItem(QUEUE_KEY, JSON.stringify(remaining))
  return q.length - remaining.length
}
