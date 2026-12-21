import { describe, expect, it } from 'vitest'
import { computeCuriousAwards } from './awards'
import { category, nomination, nominee, person, vote } from './fixtures'
import { computeCategoryResult } from './results'

const people = ['a', 'b', 'c', 'd'].map(person)
const nominees = [
  nominee('xA', 'x', 'a'),
  nominee('xB', 'x', 'b'),
  nominee('xT', 'x', null),
  nominee('yA', 'y', 'a'),
  nominee('yC', 'y', 'c'),
]
const votes = [
  // x: gana A (a) con 2 votos
  vote('x', 'a', 'xB'),
  vote('x', 'b', 'xA'),
  vote('x', 'c', 'xA'),
  vote('x', 'd', 'xT'),
  // y: empate entre A (a) y C (c)
  vote('y', 'a', 'yC'),
  vote('y', 'b', 'yC'),
  vote('y', 'c', 'yA'),
  vote('y', 'd', 'yA'),
]
const nominations = [
  nomination('x', 'b', 'xA'),
  nomination('x', 'c', 'xA'),
  nomination('x', 'a', 'xB'),
  nomination('y', 'b', 'yC'),
  nomination('y', 'd', 'yA'),
]
const results = [category('x'), category('y')].map((c) => computeCategoryResult(c, nominees, votes))
const awards = computeCuriousAwards({ results, votes, nominations, participants: people })
const award = (id: string) => awards.find((a) => a.id === id)

describe('premios curiosos', () => {
  it('rey de la noche: quien más premios gana (los empates cuentan)', () => {
    expect(award('mas-premiado')).toMatchObject({ winners: ['A'], detail: '2 premios' })
  })

  it('un texto vinculado cuenta para su miembro, una sola vez por categoría', () => {
    const linked = ['p1', 'p2'].map((id) => ({
      ...nominee(id, 'z', null),
      linked_participant_ids: ['d'],
    }))
    const tied = [vote('z', 'a', 'p1'), vote('z', 'b', 'p2')]
    const result = computeCategoryResult(category('z'), linked, tied)
    const [king] = computeCuriousAwards({
      results: [result],
      votes: tied,
      nominations: [],
      participants: people,
    })
    expect(king).toMatchObject({ id: 'mas-premiado', winners: ['D'], detail: '1 premio' })
  })

  it('un nominado vinculado a varios cuenta para cada uno', () => {
    const couple = { ...nominee('pareja', 'z', null), linked_participant_ids: ['c', 'd'] }
    const cast = [vote('z', 'a', 'pareja')]
    const [king] = computeCuriousAwards({
      results: [computeCategoryResult(category('z'), [couple], cast)],
      votes: cast,
      nominations: [],
      participants: people,
    })
    expect(king).toMatchObject({ winners: ['C', 'D'], detail: '1 premio' })
  })

  it('el que más nominó', () => {
    expect(award('mas-nominador')).toMatchObject({ winners: ['B'], detail: '2 nominaciones' })
  })

  it('voto más solitario', () => {
    expect(award('voto-solitario')?.winners).toEqual(['A', 'D'])
  })

  it('buen ojo: quien más veces votó al ganador', () => {
    expect(award('buen-ojo')).toMatchObject({ detail: '2 de 2 aciertos' })
    expect(award('buen-ojo')?.winners).toEqual(['B', 'C'])
  })

  it('siempre nominado, nunca premiado', () => {
    expect(award('nominado-sin-ganar')).toMatchObject({ winners: ['B'] })
  })

  it('mayor consenso y premio más reñido', () => {
    expect(award('mayor-consenso')).toMatchObject({ winners: ['Premio x'] })
    expect(award('mas-renido')).toMatchObject({
      winners: ['Premio y'],
      detail: 'Terminó en empate',
    })
  })

  it('sin categorías reveladas no hay premios', () => {
    expect(computeCuriousAwards({ results: [], votes, nominations, participants: people })).toEqual(
      [],
    )
  })
})
