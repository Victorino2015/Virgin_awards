import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import type { EditionPhase, EditionRow } from '@/lib/database.types'
import { Button, ConfirmDialog, ErrorAlert, PhaseSteps } from '@/shared/components'
import { keys } from '@/shared/data/queries'
import { galaPhases, phaseLabels } from '@/shared/lib/labels'
import { setPhase } from './api'

const phaseEffects: Record<EditionPhase, string> = {
  setup: 'La gala queda en preparación.',
  nominations: 'Los miembros podrán proponer candidatos en todas las categorías.',
  voting:
    'Se cierran las nominaciones y se abre la votación. Solo se podrá votar a los candidatos aprobados.',
  gala: 'Se cierra la votación: los votos quedan bloqueados y los resultados siguen ocultos hasta revelarlos en la presentación.',
  closed:
    'Se revelan todas las categorías y los miembros podrán ver los resultados y las estadísticas.',
}

export function PhaseControl({ edition }: { edition: EditionRow }) {
  const queryClient = useQueryClient()
  const [target, setTarget] = useState<EditionPhase | null>(null)
  const change = useMutation({
    mutationFn: (phase: EditionPhase) => setPhase(edition.id, phase),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: keys.all })
      setTarget(null)
    },
  })

  const index = galaPhases.indexOf(edition.phase)
  const next = galaPhases.at(index + 1)
  const previous = index > 0 ? galaPhases.at(index - 1) : undefined
  const ask = (phase: EditionPhase) => {
    change.reset()
    setTarget(phase)
  }

  return (
    <div className="space-y-4">
      <PhaseSteps phase={edition.phase} />
      <div className="flex flex-wrap items-center gap-3">
        {next ? (
          <Button
            onClick={() => {
              ask(next)
            }}
          >
            Pasar a «{phaseLabels[next]}» →
          </Button>
        ) : (
          <p className="text-sm text-stone-400">
            La gala está cerrada. ¡Enhorabuena a los ganadores!
          </p>
        )}
        {previous && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              ask(previous)
            }}
          >
            ← Volver a «{phaseLabels[previous]}»
          </Button>
        )}
      </div>
      <ConfirmDialog
        open={target !== null}
        title={target ? `Pasar a «${phaseLabels[target]}»` : ''}
        confirmLabel="Cambiar fase"
        loading={change.isPending}
        danger={target === 'closed'}
        onCancel={() => {
          setTarget(null)
        }}
        onConfirm={() => {
          if (target) change.mutate(target)
        }}
      >
        <p>{target && phaseEffects[target]}</p>
        <ErrorAlert error={change.error} />
      </ConfirmDialog>
    </div>
  )
}
