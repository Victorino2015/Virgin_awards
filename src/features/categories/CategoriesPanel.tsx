import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState, type SubmitEvent } from 'react'
import type { CategoryRow, CategoryStatus, NomineeKind } from '@/lib/database.types'
import {
  Alert,
  Badge,
  Button,
  Card,
  Checkbox,
  ConfirmDialog,
  EmptyState,
  ErrorAlert,
  Modal,
  PageLoader,
  SelectField,
  TextArea,
  TextField,
} from '@/shared/components'
import { keys, useActiveEdition, useCategories, useNominees } from '@/shared/data/queries'
import {
  categoryStatusLabels,
  categoryStatusOrder,
  nomineeKindLabels,
  nomineeKinds,
} from '@/shared/lib/labels'
import { slugify } from '@/shared/lib/slug'
import {
  createCategory,
  deleteCategory,
  setCategoryStatus,
  swapPositions,
  updateCategory,
} from './api'
import { CategoryStatusBadge } from './CategoryStatusBadge'

function CategoryForm({
  editionId,
  category,
  nextPosition,
  onSaved,
}: {
  editionId: string
  category?: CategoryRow
  nextPosition: number
  onSaved: () => void
}) {
  const queryClient = useQueryClient()
  const [name, setName] = useState(category?.name ?? '')
  const [slug, setSlug] = useState(category?.slug ?? '')
  const [slugTouched, setSlugTouched] = useState(Boolean(category))
  const [description, setDescription] = useState(category?.description ?? '')
  const [kinds, setKinds] = useState<NomineeKind[]>(category?.allowed_kinds ?? [...nomineeKinds])
  const [limit, setLimit] = useState(String(category?.nominations_limit ?? ''))
  const [status, setStatus] = useState<CategoryStatus>(category?.status ?? 'draft')
  const [formError, setFormError] = useState<string | null>(null)

  const save = useMutation({
    mutationFn: async () => {
      const values = {
        name: name.trim(),
        slug: slugify(slug || name),
        description: description.trim(),
        allowed_kinds: kinds,
        nominations_limit: limit ? Number(limit) : null,
        status,
      }
      if (category) await updateCategory(category.id, values)
      else await createCategory({ ...values, edition_id: editionId, position: nextPosition })
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: keys.all })
      onSaved()
    },
  })

  const onSubmit = (event: SubmitEvent) => {
    event.preventDefault()
    if (kinds.length === 0) {
      setFormError('Elige al menos un tipo de nominado.')
      return
    }
    if (!slugify(slug || name)) {
      setFormError('El nombre necesita al menos una letra o un número.')
      return
    }
    setFormError(null)
    save.mutate()
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <TextField
        label="Nombre del premio"
        required
        placeholder="Mejor vídeo del año"
        value={name}
        onChange={(event) => {
          setName(event.target.value)
          if (!slugTouched) setSlug(slugify(event.target.value))
        }}
      />
      <TextField
        label="Identificador"
        hint="Se usa en los enlaces y en la exportación."
        value={slug}
        onChange={(event) => {
          setSlugTouched(true)
          setSlug(event.target.value)
        }}
      />
      <TextArea
        label="Descripción"
        value={description}
        onChange={(event) => {
          setDescription(event.target.value)
        }}
      />
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium text-stone-300">Qué se puede nominar</legend>
        <div className="flex flex-wrap gap-4">
          {nomineeKinds.map((kind) => (
            <Checkbox
              key={kind}
              label={nomineeKindLabels[kind]}
              checked={kinds.includes(kind)}
              onChange={(event) => {
                setKinds(
                  event.target.checked
                    ? nomineeKinds.filter((k) => k === kind || kinds.includes(k))
                    : kinds.filter((k) => k !== kind),
                )
              }}
            />
          ))}
        </div>
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="Límite de nominaciones por persona"
          type="number"
          min={1}
          hint="Vacío = el de la edición."
          value={limit}
          onChange={(event) => {
            setLimit(event.target.value)
          }}
        />
        <SelectField
          label="Estado"
          value={status}
          onChange={(event) => {
            setStatus(event.target.value as CategoryStatus)
          }}
        >
          {categoryStatusOrder.map((value) => (
            <option key={value} value={value}>
              {categoryStatusLabels[value]}
            </option>
          ))}
        </SelectField>
      </div>
      {formError && <ErrorAlert error={{ message: formError }} />}
      <ErrorAlert error={save.error} />
      <div className="flex justify-end">
        <Button type="submit" loading={save.isPending}>
          {category ? 'Guardar' : 'Crear categoría'}
        </Button>
      </div>
    </form>
  )
}

export function CategoriesPanel() {
  const queryClient = useQueryClient()
  const edition = useActiveEdition()
  const editionId = edition.data?.id
  const categories = useCategories(editionId)
  const nominees = useNominees(editionId)
  const [editing, setEditing] = useState<CategoryRow | 'new' | null>(null)
  const [deleting, setDeleting] = useState<CategoryRow | null>(null)

  const refresh = () => queryClient.invalidateQueries({ queryKey: keys.all })
  const move = useMutation({
    mutationFn: ([a, b]: [CategoryRow, CategoryRow]) => swapPositions(a, b),
    onSettled: refresh,
  })
  const changeStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: CategoryStatus }) =>
      setCategoryStatus(id, status),
    onSettled: refresh,
  })
  const remove = useMutation({
    mutationFn: (id: string) => deleteCategory(id),
    onSuccess: async () => {
      await refresh()
      setDeleting(null)
    },
  })

  if (edition.isPending || categories.isPending) return <PageLoader />
  if (!editionId) return <Alert tone="info">Crea primero una edición en la pestaña Edición.</Alert>
  if (categories.error) return <ErrorAlert error={categories.error} />

  const list = categories.data
  const nomineeCount = (id: string) =>
    (nominees.data ?? []).filter((n) => n.category_id === id && n.status !== 'rejected').length
  const nextPosition = Math.max(0, ...list.map((c) => c.position)) + 1

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-stone-400">{list.length} categorías. Las de borrador solo las ves tú.</p>
        <Button
          onClick={() => {
            setEditing('new')
          }}
        >
          Nueva categoría
        </Button>
      </div>
      <ErrorAlert error={move.error ?? changeStatus.error} />

      {list.length === 0 ? (
        <EmptyState icon="🏆" title="Todavía no hay categorías">
          Crea el primer premio: «Mejor vídeo del año», «Frase del año»…
        </EmptyState>
      ) : (
        <ol className="space-y-3">
          {list.map((category, index) => {
            const previous = list[index - 1]
            const next = list[index + 1]
            return (
              <li key={category.id}>
                <Card className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <div className="flex gap-1 sm:flex-col">
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Subir ${category.name}`}
                      disabled={!previous || move.isPending}
                      onClick={() => {
                        if (previous) move.mutate([category, previous])
                      }}
                    >
                      ▲
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Bajar ${category.name}`}
                      disabled={!next || move.isPending}
                      onClick={() => {
                        if (next) move.mutate([category, next])
                      }}
                    >
                      ▼
                    </Button>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-stone-500">{index + 1}.</span>
                      <span className="font-semibold">{category.name}</span>
                      <CategoryStatusBadge status={category.status} />
                    </div>
                    {category.description && (
                      <p className="mt-1 text-sm text-stone-400">{category.description}</p>
                    )}
                    <div className="mt-2 flex flex-wrap gap-1">
                      {category.allowed_kinds.map((kind) => (
                        <Badge key={kind}>{nomineeKindLabels[kind]}</Badge>
                      ))}
                      <Badge tone="purple">{nomineeCount(category.id)} nominados</Badge>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label={`Estado de ${category.name}`}
                      className="border-night-600 bg-night-900 rounded-lg border px-2 py-1.5 text-sm"
                      value={category.status}
                      onChange={(event) => {
                        changeStatus.mutate({
                          id: category.id,
                          status: event.target.value as CategoryStatus,
                        })
                      }}
                    >
                      {categoryStatusOrder.map((value) => (
                        <option key={value} value={value}>
                          {categoryStatusLabels[value]}
                        </option>
                      ))}
                    </select>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setEditing(category)
                      }}
                    >
                      Editar
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-red-300"
                      onClick={() => {
                        remove.reset()
                        setDeleting(category)
                      }}
                    >
                      Borrar
                    </Button>
                  </div>
                </Card>
              </li>
            )
          })}
        </ol>
      )}

      <Modal
        open={editing !== null}
        title={editing === 'new' ? 'Nueva categoría' : 'Editar categoría'}
        onClose={() => {
          setEditing(null)
        }}
      >
        {editing !== null && (
          <CategoryForm
            editionId={editionId}
            category={editing === 'new' ? undefined : editing}
            nextPosition={nextPosition}
            onSaved={() => {
              setEditing(null)
            }}
          />
        )}
      </Modal>

      <ConfirmDialog
        open={deleting !== null}
        title="Borrar categoría"
        confirmLabel="Borrar para siempre"
        danger
        loading={remove.isPending}
        onCancel={() => {
          setDeleting(null)
        }}
        onConfirm={() => {
          if (deleting) remove.mutate(deleting.id)
        }}
      >
        <p>
          Se borrará <strong>{deleting?.name}</strong> con todos sus nominados, nominaciones y
          votos. No se puede deshacer.
        </p>
        <ErrorAlert error={remove.error} />
      </ConfirmDialog>
    </div>
  )
}
