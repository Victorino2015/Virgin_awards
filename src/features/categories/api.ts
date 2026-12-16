import type { CategoryRow, CategoryStatus, Database } from '@/lib/database.types'
import { getSupabase } from '@/lib/supabase'
import { positionChanges } from './lib/reorder'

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

/** Guarda el orden de las categorías tal como vienen (1, 2, 3…), tocando solo las que cambian. */
export async function saveCategoryOrder(ordered: readonly CategoryRow[]): Promise<void> {
  await Promise.all(
    positionChanges(ordered).map(({ id, position }) => updateCategory(id, { position })),
  )
}
