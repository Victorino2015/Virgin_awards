import { useQuery } from '@tanstack/react-query'
import { useParams } from 'react-router'
import type {
  CategoryRow,
  EditionRow,
  NominationRow,
  NomineeRow,
  ParticipantRow,
  VoteRow,
} from '@/lib/database.types'
import { getSupabase } from '@/lib/supabase'

export const keys = {
  all: ['va'] as const,
  edition: (editionId: string) => [...keys.all, 'edition', editionId] as const,
  editions: () => [...keys.all, 'editions'] as const,
  participants: () => [...keys.all, 'participants'] as const,
  invites: () => [...keys.all, 'invites'] as const,
  categories: (editionId: string) => [...keys.all, 'categories', editionId] as const,
  nominees: (editionId: string) => [...keys.all, 'nominees', editionId] as const,
  nominations: (editionId: string) => [...keys.all, 'nominations', editionId] as const,
  votes: (editionId: string) => [...keys.all, 'votes', editionId] as const,
  participation: (editionId: string) => [...keys.all, 'participation', editionId] as const,
}

export interface ParticipationRow {
  category_id: string
  participant_id: string
  voted_at: string
}

async function categoryIds(editionId: string): Promise<string[]> {
  const { data, error } = await getSupabase()
    .from('categories')
    .select('id')
    .eq('edition_id', editionId)
  if (error) throw error
  return data.map((row) => row.id)
}

export async function fetchEdition(editionId: string): Promise<EditionRow | null> {
  const { data, error } = await getSupabase()
    .from('editions')
    .select('*')
    .eq('id', editionId)
    .maybeSingle()
  if (error) throw error
  return data
}

export function useEdition(editionId: string | undefined) {
  return useQuery({
    queryKey: keys.edition(editionId ?? ''),
    enabled: Boolean(editionId),
    queryFn: () => fetchEdition(editionId ?? ''),
  })
}

/** La gala de la URL (/galas/:editionId o /admin/galas/:editionId). */
export function useCurrentEdition() {
  const { editionId } = useParams()
  return useEdition(editionId)
}

export function useEditions(enabled = true) {
  return useQuery({
    queryKey: keys.editions(),
    enabled,
    queryFn: async (): Promise<EditionRow[]> => {
      const { data, error } = await getSupabase()
        .from('editions')
        .select('*')
        .order('created_at', { ascending: false })
      if (error) throw error
      return data
    },
  })
}

export function useParticipants() {
  return useQuery({
    queryKey: keys.participants(),
    queryFn: async (): Promise<ParticipantRow[]> => {
      const { data, error } = await getSupabase()
        .from('participants')
        .select('*')
        .order('display_name')
      if (error) throw error
      return data
    },
  })
}

export function useCategories(editionId: string | undefined) {
  return useQuery({
    queryKey: keys.categories(editionId ?? ''),
    enabled: Boolean(editionId),
    queryFn: async (): Promise<CategoryRow[]> => {
      const { data, error } = await getSupabase()
        .from('categories')
        .select('*')
        .eq('edition_id', editionId ?? '')
        .order('position')
        .order('name')
      if (error) throw error
      return data
    },
  })
}

export async function fetchNominees(editionId: string): Promise<NomineeRow[]> {
  const ids = await categoryIds(editionId)
  if (ids.length === 0) return []
  const { data, error } = await getSupabase()
    .from('nominees')
    .select('*')
    .in('category_id', ids)
    .order('created_at')
  if (error) throw error
  return data
}

export function useNominees(editionId: string | undefined) {
  return useQuery({
    queryKey: keys.nominees(editionId ?? ''),
    enabled: Boolean(editionId),
    queryFn: () => fetchNominees(editionId ?? ''),
  })
}

/** Nominaciones visibles: las propias y, tras la revelación, las de todos (RLS). */
export function useNominations(editionId: string | undefined) {
  return useQuery({
    queryKey: keys.nominations(editionId ?? ''),
    enabled: Boolean(editionId),
    queryFn: async (): Promise<NominationRow[]> => {
      const ids = await categoryIds(editionId ?? '')
      if (ids.length === 0) return []
      const { data, error } = await getSupabase()
        .from('nominations')
        .select('*')
        .in('category_id', ids)
      if (error) throw error
      return data
    },
  })
}

export async function fetchVotes(editionId: string): Promise<VoteRow[]> {
  const ids = await categoryIds(editionId)
  if (ids.length === 0) return []
  const { data, error } = await getSupabase().from('votes').select('*').in('category_id', ids)
  if (error) throw error
  return data
}

/** Votos visibles: el propio y, tras la revelación, los de todos (RLS). */
export function useVotes(editionId: string | undefined, refetchInterval?: number) {
  return useQuery({
    queryKey: keys.votes(editionId ?? ''),
    enabled: Boolean(editionId),
    refetchInterval,
    queryFn: () => fetchVotes(editionId ?? ''),
  })
}

/** Quién ha votado en cada categoría, sin decir a quién. */
export function useParticipation(editionId: string | undefined, refetchInterval?: number) {
  return useQuery({
    queryKey: keys.participation(editionId ?? ''),
    enabled: Boolean(editionId),
    refetchInterval,
    queryFn: async (): Promise<ParticipationRow[]> => {
      const { data, error } = await getSupabase().rpc('get_vote_participation', {
        p_edition_id: editionId ?? '',
      })
      if (error) throw error
      return data
    },
  })
}
