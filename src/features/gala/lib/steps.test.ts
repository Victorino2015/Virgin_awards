import { describe, expect, it } from 'vitest'
import { jumpTargets, nextStep, opensEnvelope, previousStep, type Step } from './steps'

function walk(total: number): Step[] {
  const steps: Step[] = [{ kind: 'intro' }]
  for (let i = 0; i < 20; i++) {
    const last = steps.at(-1)
    if (!last) break
    const next = nextStep(last, total)
    if (JSON.stringify(next) === JSON.stringify(last)) break
    steps.push(next)
  }
  return steps
}

const label = (s: Step) => (s.kind === 'category' ? `${s.index}:${s.stage}` : s.kind)

describe('pasos de la gala', () => {
  it('recorre cada categoría y termina en podio, premios curiosos y fin', () => {
    expect(walk(2).map(label)).toEqual([
      'intro',
      '0:nominees',
      '0:countdown',
      '0:envelope',
      '0:results',
      '1:nominees',
      '1:countdown',
      '1:envelope',
      '1:results',
      'podium',
      'awards',
      'end',
    ])
  })

  it('sin categorías va directa al podio', () => {
    expect(nextStep({ kind: 'intro' }, 0)).toEqual({ kind: 'podium' })
  })

  it('se puede saltar la cuenta atrás', () => {
    expect(nextStep({ kind: 'category', index: 0, stage: 'countdown' }, 3)).toEqual({
      kind: 'category',
      index: 0,
      stage: 'envelope',
    })
  })

  it('retrocede paso a paso dentro de una categoría', () => {
    const at = (stage: 'results' | 'envelope' | 'countdown') =>
      previousStep({ kind: 'category', index: 0, stage }, 2)
    expect(at('results')).toEqual({ kind: 'category', index: 0, stage: 'envelope' })
    expect(at('envelope')).toEqual({ kind: 'category', index: 0, stage: 'nominees' })
    expect(at('countdown')).toEqual({ kind: 'category', index: 0, stage: 'nominees' })
  })

  it('se puede ir a cualquier premio, al podio o al final', () => {
    expect(jumpTargets(2).map(label)).toEqual([
      'intro',
      '0:nominees',
      '1:nominees',
      'podium',
      'awards',
      'end',
    ])
  })

  it('retrocede a los resultados de la categoría anterior', () => {
    expect(previousStep({ kind: 'category', index: 1, stage: 'nominees' }, 2)).toEqual({
      kind: 'category',
      index: 0,
      stage: 'results',
    })
    expect(previousStep({ kind: 'podium' }, 2)).toEqual({
      kind: 'category',
      index: 1,
      stage: 'results',
    })
  })

  it('solo se abre el sobre al salir de los nominados', () => {
    expect(opensEnvelope({ kind: 'category', index: 0, stage: 'nominees' })).toBe(true)
    expect(opensEnvelope({ kind: 'category', index: 0, stage: 'results' })).toBe(false)
  })
})
