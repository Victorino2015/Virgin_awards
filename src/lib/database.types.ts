/* eslint-disable @typescript-eslint/consistent-type-definitions, @typescript-eslint/no-generated-empty-object-type --
   Formato de `supabase gen types`: supabase-js necesita alias `type` (no interfaces) y
   Record<never, never> para las secciones vacías. */

/**
 * Tipos de la base de datos, con el mismo formato que genera
 * `supabase gen types typescript`. Si cambia el esquema, regenéralos con:
 *   npx supabase gen types typescript --project-id <id> > src/lib/database.types.ts
 * o actualízalos a mano junto con la migración.
 */

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

type TableDef<Row, Required extends keyof Row, Rels = []> = {
  Row: Row
  Insert: Pick<Row, Required> & Partial<Omit<Row, Required>>
  Update: Partial<Row>
  Relationships: Rels
}

export type EditionPhase = 'setup' | 'nominations' | 'voting' | 'gala' | 'closed'
export type CategoryStatus = 'draft' | 'nominations_open' | 'voting_open' | 'closed' | 'revealed'
export type ParticipantRole = 'member' | 'admin'
export type NomineeKind = 'participant' | 'text' | 'image' | 'video'
export type NomineeStatus = 'pending' | 'approved' | 'rejected'

export type EditionRow = {
  id: string
  name: string
  phase: EditionPhase
  nominations_per_category: number | null
  created_at: string
}

export type ParticipantRow = {
  id: string
  user_id: string | null
  username: string
  display_name: string
  role: ParticipantRole
  created_at: string
}

export type CategoryRow = {
  id: string
  edition_id: string
  slug: string
  name: string
  description: string
  position: number
  status: CategoryStatus
  allowed_kinds: NomineeKind[]
  nominations_limit: number | null
  /** Todos los miembros son candidatos: no se nomina, solo se vota */
  all_members: boolean
  created_at: string
}

export type NomineeRow = {
  id: string
  category_id: string
  kind: NomineeKind
  name: string
  participant_id: string | null
  /** Miembro para el que cuenta si gana (solo textos, imágenes y vídeos) */
  linked_participant_id: string | null
  media_url: string | null
  status: NomineeStatus
  merged_into_id: string | null
  created_by: string | null
  created_at: string
}

export type NominationRow = {
  id: string
  category_id: string
  participant_id: string
  nominee_id: string
  created_at: string
}

export type ParticipantInviteRow = {
  participant_id: string
  code_hash: string
  created_at: string
}

export type VoteRow = {
  id: string
  category_id: string
  participant_id: string
  nominee_id: string
  created_at: string
  updated_at: string
}

type Rel<
  Name extends string,
  Cols extends string[],
  Ref extends string,
  RefCols extends string[],
> = {
  foreignKeyName: Name
  columns: Cols
  isOneToOne: false
  referencedRelation: Ref
  referencedColumns: RefCols
}

export type Database = {
  public: {
    Tables: {
      editions: TableDef<EditionRow, 'name'>
      participants: TableDef<ParticipantRow, 'username' | 'display_name'>
      categories: TableDef<
        CategoryRow,
        'edition_id' | 'slug' | 'name',
        [Rel<'categories_edition_id_fkey', ['edition_id'], 'editions', ['id']>]
      >
      nominees: TableDef<
        NomineeRow,
        'category_id' | 'kind' | 'name',
        [
          Rel<'nominees_category_id_fkey', ['category_id'], 'categories', ['id']>,
          Rel<'nominees_participant_id_fkey', ['participant_id'], 'participants', ['id']>,
          Rel<
            'nominees_linked_participant_id_fkey',
            ['linked_participant_id'],
            'participants',
            ['id']
          >,
          Rel<'nominees_merged_into_id_fkey', ['merged_into_id'], 'nominees', ['id']>,
          Rel<'nominees_created_by_fkey', ['created_by'], 'participants', ['id']>,
        ]
      >
      nominations: TableDef<
        NominationRow,
        'category_id' | 'participant_id' | 'nominee_id',
        [
          Rel<'nominations_category_id_fkey', ['category_id'], 'categories', ['id']>,
          Rel<'nominations_participant_id_fkey', ['participant_id'], 'participants', ['id']>,
          Rel<
            'nominations_nominee_id_category_id_fkey',
            ['nominee_id', 'category_id'],
            'nominees',
            ['id', 'category_id']
          >,
        ]
      >
      participant_invites: TableDef<
        ParticipantInviteRow,
        'participant_id' | 'code_hash',
        [Rel<'participant_invites_participant_id_fkey', ['participant_id'], 'participants', ['id']>]
      >
      votes: TableDef<
        VoteRow,
        'category_id' | 'participant_id' | 'nominee_id',
        [
          Rel<'votes_category_id_fkey', ['category_id'], 'categories', ['id']>,
          Rel<'votes_participant_id_fkey', ['participant_id'], 'participants', ['id']>,
          Rel<
            'votes_nominee_id_category_id_fkey',
            ['nominee_id', 'category_id'],
            'nominees',
            ['id', 'category_id']
          >,
        ]
      >
    }
    Views: Record<never, never>
    Functions: {
      current_participant_id: { Args: Record<never, never>; Returns: string | null }
      is_admin: { Args: Record<never, never>; Returns: boolean }
      is_privileged: { Args: Record<never, never>; Returns: boolean }
      bypass_rules: { Args: Record<never, never>; Returns: boolean }
      admin_create_invite: { Args: { p_participant_id: string }; Returns: string }
      admin_reset_access: { Args: { p_participant_id: string }; Returns: string }
      admin_delete_participant: { Args: { p_participant_id: string }; Returns: undefined }
      update_my_display_name: { Args: { p_display_name: string }; Returns: undefined }
      admin_set_phase: {
        Args: { p_edition_id: string; p_phase: EditionPhase }
        Returns: undefined
      }
      admin_merge_nominees: {
        Args: { p_source_id: string; p_target_id: string }
        Returns: undefined
      }
      propose_nominee: {
        Args: {
          p_category_id: string
          p_kind: NomineeKind
          p_name: string
          p_participant_id?: string
          p_media_url?: string
        }
        Returns: string
      }
      withdraw_nomination: {
        Args: { p_nomination_id: string }
        Returns: string[]
      }
      get_vote_participation: {
        Args: { p_edition_id: string }
        Returns: { category_id: string; participant_id: string; voted_at: string }[]
      }
    }
    Enums: {
      edition_phase: EditionPhase
      category_status: CategoryStatus
      participant_role: ParticipantRole
      nominee_kind: NomineeKind
      nominee_status: NomineeStatus
    }
    CompositeTypes: Record<never, never>
  }
}

export type Tables<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Row']
