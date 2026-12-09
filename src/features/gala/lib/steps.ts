export type Stage = 'nominees' | 'countdown' | 'envelope' | 'results'

export type Step =
  | { kind: 'intro' }
  | { kind: 'category'; index: number; stage: Stage }
  | { kind: 'podium' }
  | { kind: 'awards' }
  | { kind: 'end' }

/** Siguiente pantalla de la gala. La cuenta atrás avanza sola, pero también se puede saltar. */
export function nextStep(step: Step, total: number): Step {
  switch (step.kind) {
    case 'intro':
      return total > 0 ? { kind: 'category', index: 0, stage: 'nominees' } : { kind: 'podium' }
    case 'category':
      if (step.stage === 'nominees') return { ...step, stage: 'countdown' }
      if (step.stage === 'countdown') return { ...step, stage: 'envelope' }
      if (step.stage === 'envelope') return { ...step, stage: 'results' }
      return step.index + 1 < total
        ? { kind: 'category', index: step.index + 1, stage: 'nominees' }
        : { kind: 'podium' }
    case 'podium':
      return { kind: 'awards' }
    case 'awards':
    case 'end':
      return { kind: 'end' }
  }
}

export function previousStep(step: Step, total: number): Step {
  switch (step.kind) {
    case 'intro':
      return step
    case 'category':
      // Paso a paso hacia atrás; la cuenta atrás no se repite al retroceder
      if (step.stage === 'results') return { ...step, stage: 'envelope' }
      if (step.stage === 'envelope' || step.stage === 'countdown')
        return { ...step, stage: 'nominees' }
      return step.index === 0
        ? { kind: 'intro' }
        : { kind: 'category', index: step.index - 1, stage: 'results' }
    case 'podium':
      return total > 0
        ? { kind: 'category', index: total - 1, stage: 'results' }
        : { kind: 'intro' }
    case 'awards':
      return { kind: 'podium' }
    case 'end':
      return { kind: 'awards' }
  }
}

/** Al pasar de nominados a cuenta atrás se abre el sobre (se revela la categoría). */
export function opensEnvelope(step: Step): step is Step & { kind: 'category' } {
  return step.kind === 'category' && step.stage === 'nominees'
}

/** Pantallas a las que se puede saltar directamente desde el menú de la presentación. */
export function jumpTargets(total: number): Step[] {
  return [
    { kind: 'intro' },
    ...Array.from({ length: total }, (_, index): Step => ({
      kind: 'category',
      index,
      stage: 'nominees',
    })),
    { kind: 'podium' },
    { kind: 'awards' },
    { kind: 'end' },
  ]
}

export function stepKey(step: Step): string {
  return step.kind === 'category' ? `category:${step.index}` : step.kind
}
