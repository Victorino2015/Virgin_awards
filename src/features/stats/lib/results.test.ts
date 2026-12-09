import { describe, expect, it } from 'vitest'
import { category, nomination, nominee, person, vote } from './fixtures'
import {
  computeCategoryResult,
  computeMemberParticipation,
  computeParticipation,
  mostRepeatedNominees,
} from './results'

const X = category('x')
const nominees = [
  nominee('A', 'x', 'a'),
  nominee('B', 'x', 'b'),
  nominee('T', 'x', null),
  nominee('P', 'x', null, 'pending'),
]

describe('computeCategoryResult', () => {
  it('ordena por votos, calcula porcentajes y elige ganador', () => {
    const votes = [
      vote('x', 'a', 'B'),
      vote('x', 'b', 'A'),
      vote('x', 'c', 'A'),
      vote('x', 'd', 'T'),
    ]
    const result = computeCategoryResult(X, nominees, votes)
    expect(result.total).toBe(4)
    expect(result.entries.map((e) => [e.nominee.id, e.votes, e.share])).toEqual([
      ['A', 2, 0.5],
      ['B', 1, 0.25],
      ['T', 1, 0.25],
    ])
    expect(result.winners.map((w) => w.id)).toEqual(['A'])
    expect(result.tie).toBe(false)
    expect(result.entries[0]?.voterIds).toEqual(['b', 'c'])
  })

  it('detecta empates', () => {
    const result = computeCategoryResult(X, nominees, [vote('x', 'a', 'B'), vote('x', 'b', 'A')])
    expect(result.tie).toBe(true)
    expect(result.winners.map((w) => w.id)).toEqual(['A', 'B'])
  })

  it('sin votos no hay ganador', () => {
    const result = computeCategoryResult(X, nominees, [])
    expect(result.winners).toEqual([])
    expect(result.entries.every((e) => e.share === 0)).toBe(true)
  })
})

describe('participación', () => {
  const people = ['a', 'b', 'c'].map(person)
  const categories = [
    category('x', 'voting_open'),
    category('y', 'closed'),
    category('z', 'nominations_open'),
  ]
  const rows = [
    { category_id: 'x', participant_id: 'a' },
    { category_id: 'x', participant_id: 'b' },
    { category_id: 'y', participant_id: 'a' },
  ]

  it('dice quién falta por votar en cada categoría con votación', () => {
    const result = computeParticipation(categories, people, rows)
    expect(result.map((r) => r.category.id)).toEqual(['x', 'y'])
    expect(result[0]?.missing.map((p) => p.id)).toEqual(['c'])
    expect(result[1]?.rate).toBeCloseTo(1 / 3)
  })

  it('resume la participación de cada miembro', () => {
    const members = computeMemberParticipation(
      computeParticipation(categories, people, rows),
      people,
    )
    expect(members.map((m) => [m.participant.id, m.voted, m.total])).toEqual([
      ['a', 2, 2],
      ['b', 1, 2],
      ['c', 0, 2],
    ])
  })
})

describe('mostRepeatedNominees', () => {
  it('agrupa a la misma persona en varias categorías', () => {
    const list = [nominee('A1', 'x', 'a'), nominee('A2', 'y', 'a'), nominee('B1', 'x', 'b')]
    const result = mostRepeatedNominees(list, [
      nomination('x', 'b', 'A1'),
      nomination('y', 'c', 'A2'),
    ])
    expect(result).toEqual([{ name: 'A', participantId: 'a', categories: 2, nominations: 2 }])
  })
})
