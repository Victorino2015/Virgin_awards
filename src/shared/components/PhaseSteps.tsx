import type { EditionPhase } from '@/lib/database.types'
import { galaPhases, phaseLabels } from '@/shared/lib/labels'

/** Las fases de una gala: las pasadas hechas, la actual resaltada y las siguientes bloqueadas. */
export function PhaseSteps({ phase }: { phase: EditionPhase }) {
  const current = galaPhases.indexOf(phase)
  return (
    <ol
      className="grid grid-cols-4 gap-1 text-center text-[11px] tracking-[0.2em] uppercase sm:text-xs"
      aria-label="Fases de la gala"
    >
      {galaPhases.map((step, index) => {
        const state = index < current ? 'done' : index === current ? 'current' : 'locked'
        return (
          <li
            key={step}
            aria-current={state === 'current' ? 'step' : undefined}
            className={`border-t-2 px-1 pt-2 ${
              state === 'current'
                ? 'border-gold-500 text-gold-300'
                : state === 'done'
                  ? 'border-gold-700 text-stone-400'
                  : 'border-night-600 text-stone-600'
            }`}
          >
            {state === 'done' && <span aria-hidden>✓ </span>}
            {state === 'current' && <span aria-hidden>◆ </span>}
            {phaseLabels[step]}
            {state === 'locked' && <span className="sr-only"> (bloqueada)</span>}
          </li>
        )
      })}
    </ol>
  )
}
