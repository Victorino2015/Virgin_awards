import type {
  CategoryRow,
  CategoryStatus,
  NominationRow,
  NomineeRow,
  ParticipantRow,
  VoteRow,
} from '@/lib/database.types'

export const person = (id: string): ParticipantRow => ({
  id,
  user_id: null,
  username: id,
  display_name: id.toUpperCase(),
  role: 'member',
  created_at: '',
})

export const category = (id: string, status: CategoryStatus = 'revealed'): CategoryRow => ({
  id,
  edition_id: 'e',
  slug: id,
  name: `Premio ${id}`,
  description: '',
  position: 0,
  status,
  allowed_kinds: ['participant', 'text'],
  nominations_limit: null,
  all_members: false,
  created_at: '',
})

export const nominee = (
  id: string,
  categoryId: string,
  participantId: string | null,
  status: NomineeRow['status'] = 'approved',
): NomineeRow => ({
  id,
  category_id: categoryId,
  kind: participantId ? 'participant' : 'text',
  name: participantId ? participantId.toUpperCase() : id,
  participant_id: participantId,
  linked_participant_ids: null,
  media_url: null,
  status,
  merged_into_id: null,
  created_by: null,
  created_at: '',
})

export const vote = (categoryId: string, voter: string, nomineeId: string): VoteRow => ({
  id: `${categoryId}-${voter}`,
  category_id: categoryId,
  participant_id: voter,
  nominee_id: nomineeId,
  created_at: '',
  updated_at: '',
})

export const nomination = (categoryId: string, by: string, nomineeId: string): NominationRow => ({
  id: `${categoryId}-${by}-${nomineeId}`,
  category_id: categoryId,
  participant_id: by,
  nominee_id: nomineeId,
  created_at: '',
})
