import { describe, expect, it } from 'vitest'
import { indexAt, parseOptions, randomIndex, spinTarget } from './roulette'

describe('ruleta', () => {
  it.each([
    [0, 0, 4],
    [123, 2, 5],
    [1800, 7, 8],
    [-90, 1, 3],
  ])('desde %i grados cae en el segmento %i de %i', (current, index, count) => {
    const target = spinTarget(current, index, count)
    expect(target).toBeGreaterThanOrEqual(current + 5 * 360)
    expect(target - current).toBeLessThan(6 * 360)
    expect(indexAt(target, count)).toBe(index)
  })

  it('reparte los resultados entre todas las opciones', () => {
    const seen = new Set(Array.from({ length: 200 }, () => randomIndex(4)))
    expect([...seen].sort()).toEqual([0, 1, 2, 3])
  })

  it('lee una opción por línea', () => {
    expect(parseOptions(' Pizza \n\nSushi\n  ')).toEqual(['Pizza', 'Sushi'])
  })
})
