import { describe, expect, it } from 'vitest'
import { category, nominee, person, vote } from '@/features/stats/lib/fixtures'
import { computeCategoryResult } from '@/features/stats/lib/results'
import { computePodium } from './podium'

describe('computePodium', () => {
  it('cuenta los nominados vinculados a un miembro', () => {
    const father = { ...nominee('padre', 'x', null), linked_participant_ids: ['a', 'b'] }
    const result = computeCategoryResult(category('x'), [father], [vote('x', 'b', 'padre')])
    expect(computePodium([result], ['a', 'b', 'c'].map(person))).toMatchObject([
      { place: 1, wins: 1, people: [{ id: 'a' }, { id: 'b' }] },
    ])
  })

  it('ordena por premios y agrupa empates', () => {
    const people = ['a', 'b', 'c', 'd'].map(person)
    const nominees = ['x', 'y', 'z', 'w'].flatMap((c) => [
      nominee(`${c}a`, c, 'a'),
      nominee(`${c}b`, c, 'b'),
      nominee(`${c}c`, c, 'c'),
    ])
    const votes = [
      vote('x', 'd', 'xa'),
      vote('y', 'd', 'ya'),
      vote('z', 'd', 'zb'),
      vote('w', 'd', 'wc'),
    ]
    const results = ['x', 'y', 'z', 'w'].map((c) =>
      computeCategoryResult(category(c), nominees, votes),
    )
    const podium = computePodium(results, people)
    expect(podium.map((step) => [step.place, step.wins, step.people.map((p) => p.id)])).toEqual([
      [1, 2, ['a']],
      [2, 1, ['b', 'c']],
    ])
  })
})
