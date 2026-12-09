import type { NominationRow, ParticipantRow, VoteRow } from '@/lib/database.types'
import { formatPercent, plural } from '@/shared/lib/format'
import type { CategoryResult } from './results'

export interface CuriousAward {
  id: string
  emoji: string
  title: string
  description: string
  winners: string[]
  detail: string
}

interface AwardInput {
  /** Solo resultados de categorías reveladas */
  results: CategoryResult[]
  votes: VoteRow[]
  nominations: NominationRow[]
  participants: ParticipantRow[]
}

function leaders(counts: Map<string, number>): { ids: string[]; value: number } {
  let value = 0
  for (const count of counts.values()) value = Math.max(value, count)
  if (value === 0) return { ids: [], value }
  return { ids: [...counts].filter(([, count]) => count === value).map(([id]) => id), value }
}

function increment(counts: Map<string, number>, id: string, by = 1) {
  counts.set(id, (counts.get(id) ?? 0) + by)
}

/**
 * Premios automáticos calculados con los datos revelados: no desvelan nada
 * que no se haya visto ya en la gala.
 */
export function computeCuriousAwards({
  results,
  votes,
  nominations,
  participants,
}: AwardInput): CuriousAward[] {
  if (results.length === 0) return []
  const name = new Map(participants.map((p) => [p.id, p.display_name]))
  const names = (ids: string[]) => ids.map((id) => name.get(id) ?? '—')
  const revealedIds = new Set(results.map((r) => r.category.id))
  const revealedVotes = votes.filter((v) => revealedIds.has(v.category_id))
  const revealedNominations = nominations.filter((n) => revealedIds.has(n.category_id))
  const awards: CuriousAward[] = []

  // Más premiado: miembros del grupo que ganan más categorías
  const wins = new Map<string, number>()
  for (const result of results) {
    for (const winner of result.winners) {
      if (winner.participant_id) increment(wins, winner.participant_id)
    }
  }
  const king = leaders(wins)
  if (king.ids.length) {
    awards.push({
      id: 'mas-premiado',
      emoji: '👑',
      title: 'Rey o reina de la noche',
      description: 'Quien más estatuillas se lleva.',
      winners: names(king.ids),
      detail: plural(king.value, 'premio'),
    })
  }

  // El que más nominó
  const nominators = new Map<string, number>()
  for (const nomination of revealedNominations) increment(nominators, nomination.participant_id)
  const topNominator = leaders(nominators)
  if (topNominator.ids.length) {
    awards.push({
      id: 'mas-nominador',
      emoji: '📝',
      title: 'El que más nominó',
      description: 'Siempre con una propuesta en la mano.',
      winners: names(topNominator.ids),
      detail: plural(topNominator.value, 'nominación', 'nominaciones'),
    })
  }

  // El voto más solitario: votos a nominados que nadie más votó
  const lonely = new Map<string, number>()
  for (const result of results) {
    for (const entry of result.entries) {
      const [voter] = entry.voterIds
      if (entry.votes === 1 && voter) increment(lonely, voter)
    }
  }
  const loneliest = leaders(lonely)
  if (loneliest.ids.length) {
    awards.push({
      id: 'voto-solitario',
      emoji: '🐺',
      title: 'El voto más solitario',
      description: 'Votó a quien nadie más votó.',
      winners: names(loneliest.ids),
      detail: plural(loneliest.value, 'voto en solitario', 'votos en solitario'),
    })
  }

  // Buen ojo: quien más veces votó al ganador
  const sharp = new Map<string, number>()
  for (const result of results) {
    const winnerIds = new Set(result.winners.map((w) => w.id))
    for (const vote of revealedVotes) {
      if (vote.category_id === result.category.id && winnerIds.has(vote.nominee_id)) {
        increment(sharp, vote.participant_id)
      }
    }
  }
  const bestEye = leaders(sharp)
  if (bestEye.ids.length) {
    awards.push({
      id: 'buen-ojo',
      emoji: '🎯',
      title: 'Buen ojo',
      description: 'Quien más veces votó al ganador.',
      winners: names(bestEye.ids),
      detail: `${bestEye.value} de ${results.length} aciertos`,
    })
  }

  // Más nominado sin ganar
  const nominatedTimes = new Map<string, number>()
  for (const result of results) {
    for (const entry of result.entries) {
      const person = entry.nominee.participant_id
      if (!person || wins.has(person)) continue
      const count = revealedNominations.filter((n) => n.nominee_id === entry.nominee.id).length
      increment(nominatedTimes, person, Math.max(count, 1))
    }
  }
  const unlucky = leaders(nominatedTimes)
  if (unlucky.ids.length) {
    awards.push({
      id: 'nominado-sin-ganar',
      emoji: '🥈',
      title: 'Siempre nominado, nunca premiado',
      description: 'El que más nominaciones acumula sin llevarse ningún premio.',
      winners: names(unlucky.ids),
      detail: plural(unlucky.value, 'nominación', 'nominaciones'),
    })
  }

  // Mayor consenso y premio más reñido
  const decided = results.filter((r) => r.total > 0 && r.entries[0])
  const consensus = [...decided]
    .filter((r) => !r.tie)
    .sort((a, b) => (b.entries[0]?.share ?? 0) - (a.entries[0]?.share ?? 0))[0]
  if (consensus?.entries[0]) {
    awards.push({
      id: 'mayor-consenso',
      emoji: '🤝',
      title: 'Mayor consenso',
      description: 'El premio en el que el grupo estuvo más de acuerdo.',
      winners: [consensus.category.name],
      detail: `${formatPercent(consensus.entries[0].share)} para ${consensus.entries[0].nominee.name}`,
    })
  }
  const margin = (r: CategoryResult) => (r.entries[0]?.votes ?? 0) - (r.entries[1]?.votes ?? 0)
  const closest = decided
    .filter((r) => r.entries.length > 1)
    .sort((a, b) => margin(a) - margin(b) || b.total - a.total)[0]
  if (closest) {
    awards.push({
      id: 'mas-renido',
      emoji: '⚔️',
      title: 'Premio más reñido',
      description: 'Se decidió por la mínima.',
      winners: [closest.category.name],
      detail: closest.tie ? 'Terminó en empate' : `Ganó por ${plural(margin(closest), 'voto')}`,
    })
  }

  return awards
}
