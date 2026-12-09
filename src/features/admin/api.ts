import type {
  Database,
  EditionPhase,
  EditionRow,
  ParticipantRole,
  ParticipantRow,
} from '@/lib/database.types'
import { getSupabase } from '@/lib/supabase'

type EditionInsert = Database['public']['Tables']['editions']['Insert']
type EditionUpdate = Database['public']['Tables']['editions']['Update']

export async function createEdition(input: EditionInsert): Promise<EditionRow> {
  const { data, error } = await getSupabase().from('editions').insert(input).select().single()
  if (error) throw error
  return data
}

export async function updateEdition(id: string, patch: EditionUpdate): Promise<void> {
  const { error } = await getSupabase().from('editions').update(patch).eq('id', id)
  if (error) throw error
}

export async function activateEdition(id: string): Promise<void> {
  const { error } = await getSupabase().rpc('admin_activate_edition', { p_edition_id: id })
  if (error) throw error
}

export async function setPhase(editionId: string, phase: EditionPhase): Promise<void> {
  const { error } = await getSupabase().rpc('admin_set_phase', {
    p_edition_id: editionId,
    p_phase: phase,
  })
  if (error) throw error
}

export interface ParticipantInput {
  username: string
  display_name: string
  role: ParticipantRole
}

export async function createParticipant(input: ParticipantInput): Promise<ParticipantRow> {
  const { data, error } = await getSupabase().from('participants').insert(input).select().single()
  if (error) throw error
  return data
}

export async function updateParticipant(
  id: string,
  patch: Partial<Pick<ParticipantRow, 'display_name' | 'role'>>,
): Promise<void> {
  const { error } = await getSupabase().from('participants').update(patch).eq('id', id)
  if (error) throw error
}

export async function deleteParticipant(id: string): Promise<void> {
  const { error } = await getSupabase().rpc('admin_delete_participant', { p_participant_id: id })
  if (error) throw error
}

export async function createInvite(participantId: string): Promise<string> {
  const { data, error } = await getSupabase().rpc('admin_create_invite', {
    p_participant_id: participantId,
  })
  if (error) throw error
  return data
}

export async function resetAccess(participantId: string): Promise<string> {
  const { data, error } = await getSupabase().rpc('admin_reset_access', {
    p_participant_id: participantId,
  })
  if (error) throw error
  return data
}

export async function fetchInvites(): Promise<{ participant_id: string; created_at: string }[]> {
  const { data, error } = await getSupabase()
    .from('participant_invites')
    .select('participant_id, created_at')
  if (error) throw error
  return data
}
