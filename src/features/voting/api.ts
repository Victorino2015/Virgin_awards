import { getSupabase } from '@/lib/supabase'

/** Vota o cambia el voto (un voto por categoría y persona). */
export async function castVote(
  categoryId: string,
  participantId: string,
  nomineeId: string,
): Promise<void> {
  const { error } = await getSupabase()
    .from('votes')
    .upsert(
      { category_id: categoryId, participant_id: participantId, nominee_id: nomineeId },
      { onConflict: 'category_id,participant_id' },
    )
  if (error) throw error
}

export async function removeVote(voteId: string): Promise<void> {
  const { error } = await getSupabase().from('votes').delete().eq('id', voteId)
  if (error) throw error
}
