import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState, type SubmitEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import {
  Badge,
  Button,
  Card,
  CardTitle,
  EmptyState,
  ErrorAlert,
  PageLoader,
  TextField,
} from '@/shared/components'
import { keys, useEditions } from '@/shared/data/queries'
import { phaseLabels } from '@/shared/lib/labels'
import { createEdition } from './api'

function CreateGalaForm() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const create = useMutation({
    mutationFn: () => createEdition({ name: name.trim(), nominations_per_category: 3 }),
    onSuccess: async (edition) => {
      await queryClient.invalidateQueries({ queryKey: keys.all })
      void navigate(`/admin/galas/${edition.id}?tab=categorias`)
    },
  })

  const onSubmit = (event: SubmitEvent) => {
    event.preventDefault()
    create.mutate()
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
      <TextField
        label="Nombre de la gala"
        placeholder="VirginAwards 2026, Premios del viaje a Lisboa…"
        required
        value={name}
        onChange={(event) => {
          setName(event.target.value)
        }}
      />
      <Button type="submit" loading={create.isPending}>
        Crear gala
      </Button>
      <ErrorAlert error={create.error} className="sm:col-span-2" />
    </form>
  )
}

export function GalasPanel() {
  const editions = useEditions()

  if (editions.isPending) return <PageLoader />
  if (editions.error) return <ErrorAlert error={editions.error} />

  return (
    <div className="space-y-6">
      <Card>
        <CardTitle className="mb-1">Nueva gala</CardTitle>
        <p className="mb-4 text-sm text-stone-400">
          Empieza en fase de nominaciones. Después añade sus categorías.
        </p>
        <CreateGalaForm />
      </Card>

      {editions.data.length === 0 ? (
        <EmptyState icon="🏆" title="Todavía no hay galas" />
      ) : (
        <ul className="space-y-3">
          {editions.data.map((edition) => (
            <li key={edition.id}>
              <Link to={`/admin/galas/${edition.id}`} className="group block">
                <Card className="group-hover:border-gold-500 flex items-center justify-between gap-3 transition-colors">
                  <span className="font-display text-gold-300 text-lg">{edition.name}</span>
                  <span className="flex items-center gap-3">
                    <Badge tone="gold">{phaseLabels[edition.phase]}</Badge>
                    <span className="text-sm text-stone-400">Gestionar →</span>
                  </span>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
