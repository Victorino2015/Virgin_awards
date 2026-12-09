import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState, type SubmitEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import type { EditionRow } from '@/lib/database.types'
import { CategoriesPanel } from '@/features/categories'
import { ModerationPanel } from '@/features/nominations'
import { StatsPage } from '@/features/stats'
import {
  Alert,
  Button,
  Card,
  CardTitle,
  ConfirmDialog,
  EmptyState,
  ErrorAlert,
  PageLoader,
  TextField,
} from '@/shared/components'
import { keys, useCurrentEdition } from '@/shared/data/queries'
import { deleteEdition, updateEdition } from './api'
import { PhaseControl } from './PhaseControl'

function GalaSettings({ edition }: { edition: EditionRow }) {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [name, setName] = useState(edition.name)
  const [limit, setLimit] = useState(String(edition.nominations_per_category ?? ''))
  const [confirming, setConfirming] = useState(false)
  const save = useMutation({
    mutationFn: () =>
      updateEdition(edition.id, {
        name: name.trim(),
        nominations_per_category: limit ? Number(limit) : null,
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.all }),
  })
  const remove = useMutation({
    mutationFn: () => deleteEdition(edition.id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: keys.all })
      void navigate('/admin')
    },
  })

  const onSubmit = (event: SubmitEvent) => {
    event.preventDefault()
    save.mutate()
  }

  return (
    <div className="space-y-6">
      <Card>
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label="Nombre de la gala"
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
          <ErrorAlert error={save.error} />
          {save.isSuccess && <Alert tone="success">Cambios guardados.</Alert>}
          <Button type="submit" loading={save.isPending}>
            Guardar
          </Button>
        </form>
      </Card>
      <Card>
        <CardTitle className="mb-2">Borrar la gala</CardTitle>
        <p className="mb-4 text-sm text-stone-400">
          Se borran sus categorías, nominados, nominaciones y votos. No se puede deshacer.
        </p>
        <Button
          variant="danger"
          onClick={() => {
            setConfirming(true)
          }}
        >
          Borrar «{edition.name}»
        </Button>
      </Card>
      <ConfirmDialog
        open={confirming}
        title={`¿Borrar «${edition.name}»?`}
        confirmLabel="Borrar para siempre"
        danger
        loading={remove.isPending}
        onCancel={() => {
          setConfirming(false)
        }}
        onConfirm={() => {
          remove.mutate()
        }}
      >
        <p>Se perderán todos sus datos. No se puede deshacer.</p>
        <ErrorAlert error={remove.error} />
      </ConfirmDialog>
    </div>
  )
}

const tabs = [
  { id: 'categorias', label: 'Categorías' },
  { id: 'moderacion', label: 'Nominados' },
  { id: 'estadisticas', label: 'Estadísticas' },
  { id: 'ajustes', label: 'Ajustes' },
] as const

export function GalaManagerPage() {
  const edition = useCurrentEdition()
  const [params, setParams] = useSearchParams()
  const current = tabs.find((tab) => tab.id === params.get('tab')) ?? tabs[0]

  if (edition.isPending) return <PageLoader />
  if (edition.error) return <ErrorAlert error={edition.error} />
  if (!edition.data) return <EmptyState title="No se encuentra esta gala" />
  const gala = edition.data

  return (
    <section className="space-y-6">
      <div className="space-y-2">
        <Link to="/admin" className="text-sm text-stone-400 hover:text-stone-200">
          ← Todas las galas
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-display text-gold-400 text-3xl sm:text-4xl">{gala.name}</h1>
          <div className="flex flex-wrap gap-2">
            <Link
              to={`/galas/${gala.id}`}
              className="border-gold-600 text-gold-300 hover:bg-gold-500/10 border px-4 pt-2.5 pb-2 text-xs tracking-[0.14em] uppercase"
            >
              Ver como miembro
            </Link>
            <Link
              to={`/admin/galas/${gala.id}/presentar`}
              className="bg-gold-500 text-night-900 hover:bg-gold-400 px-4 pt-2.5 pb-2 text-xs font-semibold tracking-[0.14em] uppercase"
            >
              Presentar la gala
            </Link>
          </div>
        </div>
      </div>

      <Card>
        <CardTitle className="mb-4">Fase</CardTitle>
        <PhaseControl edition={gala} />
      </Card>

      <div role="tablist" className="border-night-700 flex gap-1 overflow-x-auto border-b">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            role="tab"
            type="button"
            aria-selected={tab.id === current.id}
            onClick={() => {
              setParams({ tab: tab.id })
            }}
            className={`-mb-px border-b-2 px-4 py-2 whitespace-nowrap transition-colors ${
              tab.id === current.id
                ? 'border-gold-500 text-gold-300'
                : 'border-transparent text-stone-400 hover:text-stone-200'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>
      <div role="tabpanel">
        {current.id === 'categorias' && <CategoriesPanel />}
        {current.id === 'moderacion' && <ModerationPanel />}
        {current.id === 'estadisticas' && <StatsPage />}
        {current.id === 'ajustes' && <GalaSettings key={gala.id} edition={gala} />}
      </div>
    </section>
  )
}
