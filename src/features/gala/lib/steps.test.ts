import { describe, expect, it } from 'vitest'
import { nextStep, opensEnvelope, previousStep, type Step } from './steps'

function walk(total: number): Step[] {
  const steps: Step[] = [{ kind: 'intro' }]
  for (let i = 0; i < 20; i++) {
    const last = steps.at(-1)
    if (!last) break
    let next = nextStep(last, total)
    // La cuenta atrás termina sola y pasa al sobre
    if (next.kind === 'category' && next.stage === 'countdown')
      next = { ...next, stage: 'envelope' }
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
      '0:envelope',
      '0:results',
      '1:nominees',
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

  it('el botón no salta la cuenta atrás', () => {
    const countdown: Step = { kind: 'category', index: 0, stage: 'countdown' }
    expect(nextStep(countdown, 3)).toEqual(countdown)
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
