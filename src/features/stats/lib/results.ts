import type {
  CategoryRow,
  CategoryStatus,
  NominationRow,
  NomineeRow,
  ParticipantRow,
  VoteRow,
} from '@/lib/database.types'

export interface NomineeResult {
  nominee: NomineeRow
  votes: number
  /** Porcentaje sobre los votos de la categoría (0 a 1) */
  share: number
  voterIds: string[]
}

export interface CategoryResult {
  category: CategoryRow
  total: number
  entries: NomineeResult[]
  winners: NomineeRow[]
  tie: boolean
}

/** Votos por nominado, ordenados de más a menos, con ganadores y empates. */
export function computeCategoryResult(
  category: CategoryRow,
  nominees: NomineeRow[],
  votes: VoteRow[],
): CategoryResult {
  const categoryVotes = votes.filter((v) => v.category_id === category.id)
  const total = categoryVotes.length
  const voted = new Set(categoryVotes.map((v) => v.nominee_id))

  const entries = nominees
    .filter(
      (n) =>
        n.category_id === category.id &&
        ((n.status === 'approved' && !n.merged_into_id) || voted.has(n.id)),
    )
    .map((nominee) => {
      const voterIds = categoryVotes
        .filter((v) => v.nominee_id === nominee.id)
        .map((v) => v.participant_id)
      return {
        nominee,
        votes: voterIds.length,
        share: total ? voterIds.length / total : 0,
        voterIds,
      }
    })
    .sort((a, b) => b.votes - a.votes || a.nominee.name.localeCompare(b.nominee.name, 'es'))

  const top = entries[0]?.votes ?? 0
  const winners = top > 0 ? entries.filter((e) => e.votes === top).map((e) => e.nominee) : []
  return { category, total, entries, winners, tie: winners.length > 1 }
}

/** Miembros para los que cuenta un nominado: él mismo o los que vinculó el admin. */
export function creditedParticipants(nominee: NomineeRow): string[] {
  return nominee.participant_id ? [nominee.participant_id] : (nominee.linked_participant_ids ?? [])
}

/** Premios de cada miembro (como mucho uno por categoría, aunque empate consigo mismo). */
export function countWins(results: CategoryResult[]): Map<string, number> {
  const wins = new Map<string, number>()
  for (const result of results) {
    for (const id of new Set(result.winners.flatMap(creditedParticipants))) {
      wins.set(id, (wins.get(id) ?? 0) + 1)
    }
  }
  return wins
}

const votingStatuses: CategoryStatus[] = ['voting_open', 'closed', 'revealed']

export interface ParticipationRow {
  category_id: string
  participant_id: string
}

export interface CategoryParticipation {
  category: CategoryRow
  voted: ParticipantRow[]
  missing: ParticipantRow[]
  rate: number
}

/** Quién ha votado y quién falta en cada categoría que ya ha pasado por votación. */
export function computeParticipation(
  categories: CategoryRow[],
  participants: ParticipantRow[],
  rows: ParticipationRow[],
): CategoryParticipation[] {
  return categories
    .filter((c) => votingStatuses.includes(c.status))
    .map((category) => {
      const voters = new Set(
        rows.filter((r) => r.category_id === category.id).map((r) => r.participant_id),
      )
      const voted = participants.filter((p) => voters.has(p.id))
      const missing = participants.filter((p) => !voters.has(p.id))
      return {
        category,
        voted,
        missing,
        rate: participants.length ? voted.length / participants.length : 0,
      }
    })
}

export interface MemberParticipation {
  participant: ParticipantRow
  voted: number
  total: number
}

export function computeMemberParticipation(
  participation: CategoryParticipation[],
  participants: ParticipantRow[],
): MemberParticipation[] {
  const total = participation.length
  return participants
    .map((participant) => ({
      participant,
      voted: participation.filter((p) => p.voted.some((v) => v.id === participant.id)).length,
      total,
    }))
    .sort(
      (a, b) =>
        b.voted - a.voted ||
        a.participant.display_name.localeCompare(b.participant.display_name, 'es'),
    )
}

export interface RepeatedNominee {
  name: string
  participantId: string | null
  categories: number
  nominations: number
}

/** Quién aparece nominado en más categorías (y cuántas nominaciones suma). */
export function mostRepeatedNominees(
  nominees: NomineeRow[],
  nominations: NominationRow[],
): RepeatedNominee[] {
  const groups = new Map<string, RepeatedNominee>()
  for (const nominee of nominees) {
    if (nominee.status !== 'approved' || nominee.merged_into_id) continue
    const key = nominee.participant_id ?? `text:${nominee.name.trim().toLowerCase()}`
    const group = groups.get(key) ?? {
      name: nominee.name,
      participantId: nominee.participant_id,
      categories: 0,
      nominations: 0,
    }
    group.categories += 1
    group.nominations += nominations.filter((n) => n.nominee_id === nominee.id).length
    groups.set(key, group)
  }
  return [...groups.values()]
    .filter((g) => g.categories > 1)
    .sort((a, b) => b.categories - a.categories || b.nominations - a.nominations)
}
