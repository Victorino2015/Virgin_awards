import type { EditionPhase } from '@/lib/database.types'
import { galaPhases, phaseLabels } from '@/shared/lib/labels'

const icons: Record<EditionPhase, string> = {
  setup: '🛠️',
  nominations: '📝',
  voting: '🗳️',
  gala: '🎬',
  closed: '🏆',
}

/** Las fases de una gala: las pasadas hechas, la actual resaltada y las siguientes bloqueadas. */
export function PhaseSteps({ phase }: { phase: EditionPhase }) {
  const current = galaPhases.indexOf(phase)
  return (
    <ol
      className="grid grid-cols-4 gap-1.5 text-center text-xs sm:text-sm"
      aria-label="Fases de la gala"
    >
      {galaPhases.map((step, index) => {
        const state = index < current ? 'done' : index === current ? 'current' : 'locked'
        return (
          <li
            key={step}
            aria-current={state === 'current' ? 'step' : undefined}
            className={`rounded-lg border px-1 py-2 ${
              state === 'current'
                ? 'border-gold-500 bg-gold-500/15 text-gold-200 font-semibold'
                : state === 'done'
                  ? 'border-night-600 text-stone-400'
                  : 'border-night-700 text-stone-600'
            }`}
          >
            <span aria-hidden className="block text-base sm:text-lg">
              {state === 'done' ? '✓' : state === 'locked' ? '🔒' : icons[step]}
            </span>
            {phaseLabels[step]}
          </li>
        )
      })}
    </ol>
  )
}
