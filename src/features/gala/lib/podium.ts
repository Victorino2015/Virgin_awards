import type { ParticipantRow } from '@/lib/database.types'
import type { CategoryResult } from '@/features/stats/lib/results'

export interface PodiumStep {
  place: 1 | 2 | 3
  people: ParticipantRow[]
  wins: number
}

/** Los tres miembros con más premios (los empates comparten puesto). */
export function computePodium(
  results: CategoryResult[],
  participants: ParticipantRow[],
): PodiumStep[] {
  const wins = new Map<string, number>()
  for (const result of results) {
    for (const winner of result.winners) {
      if (winner.participant_id)
        wins.set(winner.participant_id, (wins.get(winner.participant_id) ?? 0) + 1)
    }
  }
  const distinct = [...new Set(wins.values())].sort((a, b) => b - a).slice(0, 3)
  return distinct.map((count, index) => ({
    place: (index + 1) as 1 | 2 | 3,
    wins: count,
    people: participants.filter((p) => wins.get(p.id) === count),
  }))
}
