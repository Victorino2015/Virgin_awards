import type { Database, NomineeRow } from '@/lib/database.types'
import { getSupabase } from '@/lib/supabase'
import { deletePhoto } from '@/shared/data/photos'
import type { NomineeDraft } from './lib/draft'

type NomineeUpdate = Database['public']['Tables']['nominees']['Update']

export async function proposeNominee(categoryId: string, draft: NomineeDraft): Promise<void> {
  const { error } = await getSupabase().rpc('propose_nominee', {
    p_category_id: categoryId,
    p_kind: draft.kind,
    p_name: draft.name.trim(),
    ...(draft.kind === 'participant' ? { p_participant_id: draft.participantId } : {}),
    ...(draft.kind === 'image' || draft.kind === 'video'
      ? { p_media_url: draft.mediaUrl.trim() }
      : {}),
  })
  if (error) throw error
}

/** Sumarse a un nominado que ya existe. */
export async function supportNominee(nominee: NomineeRow): Promise<void> {
  await proposeNominee(nominee.category_id, {
    kind: nominee.kind,
    name: nominee.name,
    participantId: nominee.participant_id ?? '',
    mediaUrl: nominee.media_url ?? '',
  })
}

/**
 * Quita una nominación propia. Si nadie más lo había nominado, el nominado se
 * elimina del todo, con su foto.
 */
export async function withdrawNomination(id: string): Promise<void> {
  const { data, error } = await getSupabase().rpc('withdraw_nomination', { p_nomination_id: id })
  if (error) throw error
  // La nominación ya está quitada: si falla borrar la foto, no es un error para el miembro
  await Promise.allSettled(data.map(deletePhoto))
}

// --- Moderación (admin) ---

export async function addNominee(
  categoryId: string,
  draft: NomineeDraft,
  participantNames: Map<string, string>,
): Promise<void> {
  const isParticipant = draft.kind === 'participant'
  const { error } = await getSupabase()
    .from('nominees')
    .insert({
      category_id: categoryId,
      kind: draft.kind,
      name: isParticipant ? (participantNames.get(draft.participantId) ?? '') : draft.name.trim(),
      participant_id: isParticipant ? draft.participantId : null,
      media_url: draft.kind === 'image' || draft.kind === 'video' ? draft.mediaUrl.trim() : null,
      status: 'approved',
    })
  if (error) throw error
}

export async function updateNominee(id: string, patch: NomineeUpdate): Promise<void> {
  const { error } = await getSupabase().from('nominees').update(patch).eq('id', id)
  if (error) throw error
}

export async function approvePending(categoryId: string): Promise<void> {
  const { error } = await getSupabase()
    .from('nominees')
    .update({ status: 'approved' })
    .eq('category_id', categoryId)
    .eq('status', 'pending')
    .is('merged_into_id', null)
  if (error) throw error
}

/** Borra el nominado y, si tenía una foto subida, también la foto. */
export async function deleteNominee(nominee: NomineeRow): Promise<void> {
  const { error } = await getSupabase().from('nominees').delete().eq('id', nominee.id)
  if (error) throw error
  await deletePhoto(nominee.media_url)
}

export async function mergeNominees(sourceId: string, targetId: string): Promise<void> {
  const { error } = await getSupabase().rpc('admin_merge_nominees', {
    p_source_id: sourceId,
    p_target_id: targetId,
  })
  if (error) throw error
}
