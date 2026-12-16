import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useRef, useState, type SubmitEvent } from 'react'
import type { CategoryRow, EditionPhase, NomineeKind } from '@/lib/database.types'
import {
  Badge,
  Button,
  Card,
  Checkbox,
  ConfirmDialog,
  EmptyState,
  ErrorAlert,
  Modal,
  PageLoader,
  TextArea,
  TextField,
} from '@/shared/components'
import { keys, useCurrentEdition, useCategories, useNominees } from '@/shared/data/queries'
import { nomineeKindLabels, nomineeKinds, phaseCategoryStatus } from '@/shared/lib/labels'
import { slugify } from '@/shared/lib/slug'
import { createCategory, deleteCategory, saveCategoryOrder, updateCategory } from './api'
import { CategoryStatusBadge } from './CategoryStatusBadge'
import { moveItem } from './lib/reorder'

function CategoryForm({
  editionId,
  phase,
  category,
  nextPosition,
  onSaved,
}: {
  editionId: string
  phase: EditionPhase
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
  const [allMembers, setAllMembers] = useState(category?.all_members ?? false)
  const [formError, setFormError] = useState<string | null>(null)

  const save = useMutation({
    mutationFn: async () => {
      const values = {
        name: name.trim(),
        slug: slugify(slug || name),
        description: description.trim(),
        allowed_kinds: kinds,
        nominations_limit: limit ? Number(limit) : null,
        all_members: allMembers,
      }
      if (category) await updateCategory(category.id, values)
      else
        await createCategory({
          ...values,
          edition_id: editionId,
          position: nextPosition,
          // Una categoría nueva entra directamente en la fase actual de la gala
          status: phaseCategoryStatus[phase],
        })
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: keys.all })
      onSaved()
    },
  })

  const onSubmit = (event: SubmitEvent) => {
    event.preventDefault()
    if (!allMembers && kinds.length === 0) {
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
      <div className="border-night-600 bg-night-900/50 space-y-1 rounded-lg border p-3">
        <Checkbox
          label="👥 Todos los miembros son candidatos"
          checked={allMembers}
          onChange={(event) => {
            setAllMembers(event.target.checked)
          }}
        />
        <p className="pl-6 text-sm text-stone-400">
          Para premios como «Miembro del año»: no sale en nominaciones, todo el grupo entra como
          candidato y solo se vota.
        </p>
      </div>
      {!allMembers && (
        <>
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
          </div>
        </>
      )}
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
  const edition = useCurrentEdition()
  const editionId = edition.data?.id
  const categories = useCategories(editionId)
  const nominees = useNominees(editionId)
  const [editing, setEditing] = useState<CategoryRow | 'new' | null>(null)
  const [deleting, setDeleting] = useState<CategoryRow | null>(null)
  // Orden sin guardar: ids en el orden nuevo. null = el del servidor
  const [draft, setDraft] = useState<string[] | null>(null)
  const [dragId, setDragId] = useState<string | null>(null)
  const [compact, setCompact] = useState(false)
  const itemRefs = useRef(new Map<string, HTMLLIElement>())

  const refresh = () => queryClient.invalidateQueries({ queryKey: keys.all })
  const saveOrder = useMutation({
    mutationFn: (ordered: CategoryRow[]) => saveCategoryOrder(ordered),
    onSuccess: async (_, ordered) => {
      if (editionId)
        queryClient.setQueryData(
          keys.categories(editionId),
          ordered.map((c, index) => ({ ...c, position: index + 1 })),
        )
      setDraft(null)
      await refresh()
    },
  })
  const remove = useMutation({
    mutationFn: (id: string) => deleteCategory(id),
    onSuccess: async () => {
      await refresh()
      setDeleting(null)
    },
  })

  if (edition.isPending || categories.isPending) return <PageLoader />
  if (!edition.data || !editionId) return <ErrorAlert error={edition.error} />
  if (categories.error) return <ErrorAlert error={categories.error} />

  const serverList = categories.data
  const serverIds = serverList.map((c) => c.id)
  const byId = new Map(serverList.map((c) => [c.id, c]))
  // Las categorías que aparezcan o desaparezcan mientras se ordena no rompen el borrador
  const draftIds = draft?.filter((id) => byId.has(id))
  const orderIds = draftIds
    ? [...draftIds, ...serverIds.filter((id) => !draftIds.includes(id))]
    : serverIds
  const list = orderIds.map((id) => byId.get(id)).filter((c): c is CategoryRow => Boolean(c))
  const dirty = orderIds.some((id, index) => id !== serverIds[index])

  const move = (from: number, to: number) => {
    setDraft(moveItem(orderIds, from, to))
  }

  const dragTo = (clientY: number) => {
    if (!dragId) return
    const from = orderIds.indexOf(dragId)
    // El destino es cuántas de las demás quedan por encima del puntero
    const target = orderIds.filter((id) => {
      if (id === dragId) return false
      const rect = itemRefs.current.get(id)?.getBoundingClientRect()
      return rect ? rect.top + rect.height / 2 < clientY : false
    }).length
    if (from !== -1 && from !== target) move(from, target)
  }

  const nomineeCount = (id: string) =>
    (nominees.data ?? []).filter((n) => n.category_id === id && n.status !== 'rejected').length
  const nextPosition = Math.max(0, ...serverList.map((c) => c.position)) + 1

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-stone-400">
          {list.length} categorías. Las nuevas entran en la fase actual de la gala.
        </p>
        <div className="flex flex-wrap gap-2">
          {list.length > 1 && (
            <Button
              variant="secondary"
              aria-pressed={compact}
              onClick={() => {
                setCompact(!compact)
              }}
            >
              {compact ? 'Vista completa' : 'Vista compacta'}
            </Button>
          )}
          <Button
            onClick={() => {
              setEditing('new')
            }}
          >
            Nueva categoría
          </Button>
        </div>
      </div>
      {list.length > 1 && (
        <p className="text-sm text-stone-500">
          Arrastra el asa ⠿ (o usa ▲ ▼) para cambiar el orden y pulsa «Guardar orden».
        </p>
      )}

      {list.length === 0 ? (
        <EmptyState title="Todavía no hay categorías">
          Crea el primer premio: «Mejor vídeo del año», «Frase del año»…
        </EmptyState>
      ) : (
        <ol className={compact ? 'space-y-1.5' : 'space-y-3'}>
          {list.map((category, index) => {
            const dragging = dragId === category.id
            const isLast = index === list.length - 1
            return (
              <li
                key={category.id}
                ref={(node) => {
                  if (node) itemRefs.current.set(category.id, node)
                  else itemRefs.current.delete(category.id)
                }}
              >
                <Card
                  className={`flex items-center gap-3 transition-shadow ${
                    compact ? 'py-2! sm:py-2!' : 'flex-col sm:flex-row'
                  } ${dragging ? 'ring-gold-400 shadow-lg ring-2' : ''}`}
                >
                  <div
                    className={`flex items-center gap-1 ${compact ? '' : 'self-start sm:self-center'}`}
                  >
                    <button
                      type="button"
                      aria-label={`Arrastrar ${category.name} (o usa las flechas del teclado)`}
                      title="Arrastra para cambiar el orden"
                      className={`hover:bg-night-700 hover:text-gold-300 focus-visible:outline-gold-400 touch-none rounded-lg px-2 py-1 text-lg text-stone-400 select-none focus-visible:outline-2 ${
                        dragging ? 'cursor-grabbing' : 'cursor-grab'
                      }`}
                      onPointerDown={(event) => {
                        event.currentTarget.setPointerCapture(event.pointerId)
                        setDragId(category.id)
                      }}
                      onPointerMove={(event) => {
                        dragTo(event.clientY)
                      }}
                      onPointerUp={() => {
                        setDragId(null)
                      }}
                      onPointerCancel={() => {
                        setDragId(null)
                      }}
                      onKeyDown={(event) => {
                        const to =
                          event.key === 'ArrowUp'
                            ? index - 1
                            : event.key === 'ArrowDown'
                              ? index + 1
                              : event.key === 'Home'
                                ? 0
                                : event.key === 'End'
                                  ? list.length - 1
                                  : null
                        if (to === null) return
                        event.preventDefault()
                        move(index, to)
                      }}
                    >
                      ⠿
                    </button>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Subir ${category.name}`}
                      title="Subir (mantén Mayús para llevarla al principio)"
                      disabled={index === 0}
                      onClick={(event) => {
                        move(index, event.shiftKey ? 0 : index - 1)
                      }}
                    >
                      ▲
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Bajar ${category.name}`}
                      title="Bajar (mantén Mayús para llevarla al final)"
                      disabled={isLast}
                      onClick={(event) => {
                        move(index, event.shiftKey ? list.length - 1 : index + 1)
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
                    {!compact && category.description && (
                      <p className="mt-1 text-sm text-stone-400">{category.description}</p>
                    )}
                    {!compact && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {category.all_members ? (
                          <Badge tone="gold">👥 Todos los miembros</Badge>
                        ) : (
                          category.allowed_kinds.map((kind) => (
                            <Badge key={kind}>{nomineeKindLabels[kind]}</Badge>
                          ))
                        )}
                        <Badge tone="purple">{nomineeCount(category.id)} nominados</Badge>
                      </div>
                    )}
                  </div>
                  {!compact && (
                    <div className="flex flex-wrap items-center gap-2">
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
                  )}
                </Card>
              </li>
            )
          })}
        </ol>
      )}

      {dirty && (
        <div className="border-gold-500 bg-night-900/95 sticky bottom-4 z-10 flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3 shadow-xl backdrop-blur">
          <p className="text-gold-200 text-sm">
            Has cambiado el orden. Guárdalo para que se aplique.
          </p>
          <div className="flex gap-2">
            <Button
              variant="ghost"
              disabled={saveOrder.isPending}
              onClick={() => {
                saveOrder.reset()
                setDraft(null)
              }}
            >
              Deshacer
            </Button>
            <Button
              loading={saveOrder.isPending}
              onClick={() => {
                saveOrder.mutate(list)
              }}
            >
              Guardar orden
            </Button>
          </div>
          <ErrorAlert error={saveOrder.error} />
        </div>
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
            phase={edition.data.phase}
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
