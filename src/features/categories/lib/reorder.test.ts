import { describe, expect, it } from 'vitest'
import { moveItem, positionChanges } from './reorder'

describe('moveItem', () => {
  it('mueve hacia abajo y hacia arriba', () => {
    expect(moveItem(['a', 'b', 'c', 'd'], 0, 2)).toEqual(['b', 'c', 'a', 'd'])
    expect(moveItem(['a', 'b', 'c', 'd'], 3, 0)).toEqual(['d', 'a', 'b', 'c'])
  })

  it('limita el destino a la lista y no toca la original', () => {
    const list = ['a', 'b', 'c']
    expect(moveItem(list, 0, 99)).toEqual(['b', 'c', 'a'])
    expect(moveItem(list, 2, -5)).toEqual(['c', 'a', 'b'])
    expect(list).toEqual(['a', 'b', 'c'])
  })
})

describe('positionChanges', () => {
  it('numera desde 1 y solo devuelve lo que cambia', () => {
    expect(
      positionChanges([
        { id: 'a', position: 1 },
        { id: 'c', position: 3 },
        { id: 'b', position: 2 },
      ]),
    ).toEqual([
      { id: 'c', position: 2 },
      { id: 'b', position: 3 },
    ])
  })

  it('separa posiciones repetidas', () => {
    expect(
      positionChanges([
        { id: 'a', position: 0 },
        { id: 'b', position: 0 },
      ]),
    ).toEqual([
      { id: 'a', position: 1 },
      { id: 'b', position: 2 },
    ])
  })
})
