import type { CategoryRow, CategoryStatus, Database } from '@/lib/database.types'
import { getSupabase } from '@/lib/supabase'

type CategoryInsert = Database['public']['Tables']['categories']['Insert']
type CategoryUpdate = Database['public']['Tables']['categories']['Update']

export async function createCategory(input: CategoryInsert): Promise<void> {
  const { error } = await getSupabase().from('categories').insert(input)
  if (error) throw error
}

export async function updateCategory(id: string, patch: CategoryUpdate): Promise<void> {
  const { error } = await getSupabase().from('categories').update(patch).eq('id', id)
  if (error) throw error
}

export async function setCategoryStatus(id: string, status: CategoryStatus): Promise<void> {
  await updateCategory(id, { status })
}

export async function deleteCategory(id: string): Promise<void> {
  const { error } = await getSupabase().from('categories').delete().eq('id', id)
  if (error) throw error
}

/** Intercambia la posición de dos categorías (para subir y bajar). */
export async function swapPositions(a: CategoryRow, b: CategoryRow): Promise<void> {
  // Si comparten posición, se separan para que el orden quede estable
  const posA = a.position === b.position ? b.position + 1 : b.position
  await updateCategory(a.id, { position: posA })
  await updateCategory(b.id, { position: a.position })
}
