import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState, type SubmitEvent } from 'react'
import type { EditionPhase, EditionRow } from '@/lib/database.types'
import {
  Alert,
  Badge,
  Button,
  Card,
  CardTitle,
  ConfirmDialog,
  ErrorAlert,
  PageLoader,
  TextField,
} from '@/shared/components'
import { keys, useActiveEdition, useEditions } from '@/shared/data/queries'
import { fromDateTimeLocal, toDateTimeLocal } from '@/shared/lib/format'
import { phaseLabels, phaseOrder } from '@/shared/lib/labels'
import { activateEdition, createEdition, setPhase, updateEdition } from './api'

const phaseEffects: Record<EditionPhase, string> = {
  setup: 'Solo cambia la fase de la edición. Las categorías no se tocan.',
  nominations:
    'Abre las nominaciones en todas las categorías publicadas (no en borradores ni en las ya reveladas).',
  voting:
    'Cierra las nominaciones y abre la votación en todas las categorías publicadas (no en las ya reveladas).',
  gala: 'Cierra la votación: los votos quedan bloqueados y los resultados siguen ocultos hasta revelarlos en la gala.',
  closed: 'Revela los resultados de todas las categorías publicadas. Úsalo al acabar la gala.',
}

const dateFields = [
  ['nominations_open_at', 'Apertura de nominaciones'],
  ['nominations_close_at', 'Cierre de nominaciones'],
  ['voting_open_at', 'Apertura de votación'],
  ['voting_close_at', 'Cierre de votación'],
  ['gala_at', 'Gala'],
] as const

type DateField = (typeof dateFields)[number][0]

function useInvalidateEditions() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: keys.all })
}

function CreateEditionForm({ onDone }: { onDone?: () => void }) {
  const invalidate = useInvalidateEditions()
  const year = new Date().getFullYear()
  const [form, setForm] = useState({ year: String(year), name: `VirginAwards ${year}` })
  const create = useMutation({
    mutationFn: async () => {
      const edition = await createEdition({
        year: Number(form.year),
        name: form.name.trim(),
        nominations_per_category: 3,
      })
      await activateEdition(edition.id)
    },
    onSuccess: async () => {
      await invalidate()
      onDone?.()
    },
  })

  const onSubmit = (event: SubmitEvent) => {
    event.preventDefault()
    create.mutate()
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-[8rem_1fr_auto] sm:items-end">
      <TextField
        label="Año"
        type="number"
        min={2000}
        max={2100}
        required
        value={form.year}
        onChange={(event) => {
          setForm({ ...form, year: event.target.value })
        }}
      />
      <TextField
        label="Nombre"
        required
        value={form.name}
        onChange={(event) => {
          setForm({ ...form, name: event.target.value })
        }}
      />
      <Button type="submit" loading={create.isPending}>
        Crear y activar
      </Button>
      <ErrorAlert error={create.error} className="sm:col-span-3" />
    </form>
  )
}

function EditionSettings({ edition }: { edition: EditionRow }) {
  const invalidate = useInvalidateEditions()
  const [name, setName] = useState(edition.name)
  const [limit, setLimit] = useState(String(edition.nominations_per_category ?? ''))
  const [dates, setDates] = useState<Record<DateField, string>>(() => ({
    nominations_open_at: toDateTimeLocal(edition.nominations_open_at),
    nominations_close_at: toDateTimeLocal(edition.nominations_close_at),
    voting_open_at: toDateTimeLocal(edition.voting_open_at),
    voting_close_at: toDateTimeLocal(edition.voting_close_at),
    gala_at: toDateTimeLocal(edition.gala_at),
  }))
  const save = useMutation({
    mutationFn: () =>
      updateEdition(edition.id, {
        name: name.trim(),
        nominations_per_category: limit ? Number(limit) : null,
        nominations_open_at: fromDateTimeLocal(dates.nominations_open_at),
        nominations_close_at: fromDateTimeLocal(dates.nominations_close_at),
        voting_open_at: fromDateTimeLocal(dates.voting_open_at),
        voting_close_at: fromDateTimeLocal(dates.voting_close_at),
        gala_at: fromDateTimeLocal(dates.gala_at),
      }),
    onSuccess: invalidate,
  })

  const onSubmit = (event: SubmitEvent) => {
    event.preventDefault()
    save.mutate()
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="Nombre de la edición"
          required
          value={name}
          onChange={(event) => {
            setName(event.target.value)
          }}
        />
        <TextField
          label="Nominaciones por persona y categoría"
          type="number"
          min={1}
          hint="Vacío = sin límite. Cada categoría puede cambiarlo."
          value={limit}
          onChange={(event) => {
            setLimit(event.target.value)
          }}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {dateFields.map(([field, label]) => (
          <TextField
            key={field}
            label={label}
            type="datetime-local"
            hint="Informativa: se muestra como cuenta atrás. Las fases las cambias tú."
            value={dates[field]}
            onChange={(event) => {
              setDates({ ...dates, [field]: event.target.value })
            }}
          />
        ))}
      </div>
      <ErrorAlert error={save.error} />
      {save.isSuccess && <Alert tone="success">Cambios guardados.</Alert>}
      <Button type="submit" loading={save.isPending}>
        Guardar edición
      </Button>
    </form>
  )
}

function PhaseControl({ edition }: { edition: EditionRow }) {
  const invalidate = useInvalidateEditions()
  const [target, setTarget] = useState<EditionPhase | null>(null)
  const change = useMutation({
    mutationFn: (phase: EditionPhase) => setPhase(edition.id, phase),
    onSuccess: async () => {
      await invalidate()
      setTarget(null)
    },
  })

  return (
    <>
      <ol className="grid gap-2 sm:grid-cols-5">
        {phaseOrder.map((phase, index) => {
          const current = phase === edition.phase
          return (
            <li key={phase}>
              <button
                type="button"
                disabled={current}
                onClick={() => {
                  change.reset()
                  setTarget(phase)
                }}
                className={`w-full rounded-lg border px-3 py-3 text-left transition-colors ${
                  current
                    ? 'border-gold-500 bg-gold-500/15 text-gold-200'
                    : 'border-night-600 hover:border-gold-600 hover:bg-night-700 text-stone-300'
                }`}
              >
                <span className="block text-xs text-stone-500">Fase {index + 1}</span>
                <span className="font-semibold">{phaseLabels[phase]}</span>
                {current && <span className="mt-1 block text-xs">● Actual</span>}
              </button>
            </li>
          )
        })}
      </ol>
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
        <p className="text-sm text-stone-500">
          Después puedes ajustar cada categoría por separado en la pestaña Categorías.
        </p>
        <ErrorAlert error={change.error} />
      </ConfirmDialog>
    </>
  )
}

export function EditionPanel() {
  const active = useActiveEdition()
  const editions = useEditions()
  const invalidate = useInvalidateEditions()
  const [creating, setCreating] = useState(false)
  const activate = useMutation({ mutationFn: activateEdition, onSuccess: invalidate })

  if (active.isPending || editions.isPending) return <PageLoader />
  if (active.error) return <ErrorAlert error={active.error} />

  const edition = active.data
  const others = (editions.data ?? []).filter((item) => item.id !== edition?.id)

  return (
    <div className="space-y-6">
      {edition ? (
        <>
          <Card>
            <div className="mb-4 flex flex-wrap items-center gap-3">
              <CardTitle>{edition.name}</CardTitle>
              <Badge tone="gold">Activa</Badge>
              <Badge tone="blue">{phaseLabels[edition.phase]}</Badge>
            </div>
            <PhaseControl edition={edition} />
          </Card>
          <Card>
            <CardTitle className="mb-4">Ajustes</CardTitle>
            <EditionSettings key={edition.id} edition={edition} />
          </Card>
        </>
      ) : (
        <Card>
          <CardTitle className="mb-2">Crea la primera edición</CardTitle>
          <p className="mb-4 text-sm text-stone-400">
            Cada año es una edición con sus categorías, nominados y votos.
          </p>
          <CreateEditionForm />
        </Card>
      )}

      {edition && (
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle>Otras ediciones</CardTitle>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setCreating(!creating)
              }}
            >
              {creating ? 'Cancelar' : 'Nueva edición'}
            </Button>
          </div>
          {creating && (
            <div className="mt-4">
              <CreateEditionForm
                onDone={() => {
                  setCreating(false)
                }}
              />
            </div>
          )}
          <ErrorAlert error={activate.error} className="mt-3" />
          {others.length === 0 ? (
            <p className="mt-3 text-sm text-stone-500">No hay otras ediciones.</p>
          ) : (
            <ul className="divide-night-700 mt-3 divide-y">
              {others.map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-3 py-2">
                  <span>
                    {item.name} <span className="text-stone-500">({item.year})</span>
                  </span>
                  <Button
                    size="sm"
                    variant="ghost"
                    loading={activate.isPending && activate.variables === item.id}
                    onClick={() => {
                      activate.mutate(item.id)
                    }}
                  >
                    Activar
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
    </div>
  )
}
