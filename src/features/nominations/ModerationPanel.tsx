import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useRef, useState, type SubmitEvent } from 'react'
import type { CategoryRow, NomineeRow, ParticipantRow } from '@/lib/database.types'
import { useMe } from '@/features/participants'
import {
  Alert,
  Avatar,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorAlert,
  MediaView,
  Modal,
  PageLoader,
  SelectField,
  TextField,
} from '@/shared/components'
import {
  keys,
  useCurrentEdition,
  useCategories,
  useNominations,
  useNominees,
  useParticipants,
} from '@/shared/data/queries'
import { categoryStatusLabels, nomineeKindLabels, nomineeStatusLabels } from '@/shared/lib/labels'
import { isValidImageUrl, parseVideoUrl } from '@/shared/lib/media'
import { addNominee, approvePending, deleteNominee, mergeNominees, updateNominee } from './api'
import { emptyDraft, validateDraft, type NomineeDraft } from './lib/draft'
import { NomineeFields } from './NomineeFields'

const statusTone = { pending: 'amber', approved: 'green', rejected: 'red' } as const

type Filter = 'all' | NomineeRow['status'] | 'merged'

const filterLabels: Record<Filter, string> = {
  all: 'Todos',
  pending: 'Pendientes',
  approved: 'Aprobados',
  rejected: 'Rechazados',
  merged: 'Fusionados',
}
const filters = Object.keys(filterLabels) as Filter[]

/** Los fusionados se guardan como rechazados, pero se muestran aparte. */
function matchesFilter(nominee: NomineeRow, filter: Filter): boolean {
  if (filter === 'all') return true
  return (nominee.merged_into_id ? 'merged' : nominee.status) === filter
}

function AddNomineeForm({ category, onDone }: { category: CategoryRow; onDone: () => void }) {
  const queryClient = useQueryClient()
  const participants = useParticipants()
  const [draft, setDraft] = useState<NomineeDraft>(() =>
    emptyDraft(category.allowed_kinds[0] ?? 'text'),
  )
  const [formError, setFormError] = useState<string | null>(null)
  const names = new Map((participants.data ?? []).map((p) => [p.id, p.display_name]))
  const add = useMutation({
    mutationFn: () => addNominee(category.id, draft, names),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: keys.all })
      onDone()
    },
  })

  const onSubmit = (event: SubmitEvent) => {
    event.preventDefault()
    const problem = validateDraft(draft)
    setFormError(problem)
    if (!problem) add.mutate()
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <NomineeFields
        draft={draft}
        allowedKinds={category.allowed_kinds}
        participants={participants.data ?? []}
        onChange={setDraft}
      />
      <p className="text-xs text-stone-500">Los nominados que añade el admin entran aprobados.</p>
      {formError && <ErrorAlert error={{ message: formError }} />}
      <ErrorAlert error={add.error} />
      <div className="flex justify-end">
        <Button type="submit" loading={add.isPending}>
          Añadir nominado
        </Button>
      </div>
    </form>
  )
}

function EditNomineeForm({ nominee, onDone }: { nominee: NomineeRow; onDone: () => void }) {
  const queryClient = useQueryClient()
  const [name, setName] = useState(nominee.name)
  const [mediaUrl, setMediaUrl] = useState(nominee.media_url ?? '')
  const [formError, setFormError] = useState<string | null>(null)
  const hasMedia = nominee.kind === 'image' || nominee.kind === 'video'
  const save = useMutation({
    mutationFn: () =>
      updateNominee(nominee.id, {
        name: name.trim(),
        media_url: hasMedia ? mediaUrl.trim() : null,
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: keys.all })
      onDone()
    },
  })

  const onSubmit = (event: SubmitEvent) => {
    event.preventDefault()
    let problem: string | null = name.trim() ? null : 'El nombre no puede quedar vacío.'
    if (!problem && nominee.kind === 'video' && !parseVideoUrl(mediaUrl)) {
      problem = 'El enlace debe ser de YouTube o Vimeo.'
    }
    if (!problem && nominee.kind === 'image' && !isValidImageUrl(mediaUrl)) {
      problem = 'El enlace debe empezar por https://'
    }
    setFormError(problem)
    if (!problem) save.mutate()
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <TextField
        label="Nombre"
        value={name}
        onChange={(event) => {
          setName(event.target.value)
        }}
      />
      {hasMedia && (
        <TextField
          label="Enlace"
          type="url"
          value={mediaUrl}
          onChange={(event) => {
            setMediaUrl(event.target.value)
          }}
        />
      )}
      {formError && <ErrorAlert error={{ message: formError }} />}
      <ErrorAlert error={save.error} />
      <div className="flex justify-end">
        <Button type="submit" loading={save.isPending}>
          Guardar
        </Button>
      </div>
    </form>
  )
}

/** Miembros para los que cuenta un texto, imagen o vídeo si gana. */
function LinkedMembers({
  linkedIds,
  participants,
  disabled,
  error,
  onChange,
}: {
  linkedIds: string[]
  participants: ParticipantRow[]
  disabled: boolean
  error: unknown
  onChange: (ids: string[]) => void
}) {
  const linked = participants.filter((p) => linkedIds.includes(p.id))
  const available = participants.filter((p) => !linkedIds.includes(p.id))
  return (
    <div className="mt-auto space-y-2">
      <SelectField
        label="Si gana, cuenta para"
        value=""
        disabled={disabled || available.length === 0}
        onChange={(event) => {
          if (event.target.value) onChange([...linkedIds, event.target.value])
        }}
      >
        <option value="">
          {linked.length ? 'Añadir otro miembro…' : 'Nadie. Elige un miembro…'}
        </option>
        {available.map((p) => (
          <option key={p.id} value={p.id}>
            {p.display_name}
          </option>
        ))}
      </SelectField>
      {linked.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {linked.map((p) => (
            <li key={p.id}>
              <Button
                size="sm"
                variant="secondary"
                disabled={disabled}
                aria-label={`Quitar a ${p.display_name}`}
                onClick={() => {
                  onChange(linkedIds.filter((id) => id !== p.id))
                }}
              >
                {p.display_name} ✕
              </Button>
            </li>
          ))}
        </ul>
      )}
      <ErrorAlert error={error} />
    </div>
  )
}

type Dialog =
  | { kind: 'add'; category: CategoryRow }
  | { kind: 'edit'; nominee: NomineeRow }
  | { kind: 'merge'; nominee: NomineeRow }
  | { kind: 'delete'; nominee: NomineeRow }
  | null

export function ModerationPanel() {
  const queryClient = useQueryClient()
  const me = useMe()
  const titleRef = useRef<HTMLHeadingElement>(null)
  const edition = useCurrentEdition()
  const editionId = edition.data?.id
  const categories = useCategories(editionId)
  const nominees = useNominees(editionId)
  const nominations = useNominations(editionId)
  const participants = useParticipants()
  const [categoryId, setCategoryId] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [dialog, setDialog] = useState<Dialog>(null)
  const [mergeTarget, setMergeTarget] = useState('')

  const refresh = () => queryClient.invalidateQueries({ queryKey: keys.all })
  const setStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: NomineeRow['status'] }) =>
      updateNominee(id, { status }),
    onSettled: refresh,
  })
  const link = useMutation({
    mutationFn: ({ id, participantIds }: { id: string; participantIds: string[] }) =>
      updateNominee(id, { linked_participant_ids: participantIds }),
    onSettled: refresh,
  })
  const approveAll = useMutation({ mutationFn: approvePending, onSettled: refresh })
  const merge = useMutation({
    mutationFn: ({ source, target }: { source: string; target: string }) =>
      mergeNominees(source, target),
    onSuccess: async () => {
      await refresh()
      setDialog(null)
    },
  })
  const remove = useMutation({
    mutationFn: deleteNominee,
    onSuccess: async () => {
      await refresh()
      setDialog(null)
    },
  })

  if (edition.isPending || categories.isPending || nominees.isPending) return <PageLoader />
  if (!editionId) return <Alert tone="info">Crea primero una edición.</Alert>
  const error = categories.error ?? nominees.error
  if (error) return <ErrorAlert error={error} />

  const allCategories = categories.data ?? []
  if (allCategories.length === 0) {
    return <EmptyState title="No hay categorías">Créalas en la pestaña Categorías.</EmptyState>
  }

  const selectedIndex = Math.max(
    0,
    allCategories.findIndex((c) => c.id === categoryId),
  )
  const selected = allCategories[selectedIndex]
  if (!selected) return null
  const previous = allCategories[selectedIndex - 1]
  const next = allCategories[selectedIndex + 1]
  const goTo = (category: CategoryRow) => {
    setCategoryId(category.id)
    titleRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  const all = nominees.data ?? []
  const inCategory = all.filter((n) => n.category_id === selected.id)
  const visible = inCategory.filter((n) => matchesFilter(n, filter))
  const countOf = (option: Filter) => inCategory.filter((n) => matchesFilter(n, option)).length
  const pendingCount = inCategory.filter((n) => n.status === 'pending').length
  const names = new Map((participants.data ?? []).map((p) => [p.id, p.display_name]))
  const nominatorsOf = (id: string) =>
    (nominations.data ?? [])
      .filter((n) => n.nominee_id === id)
      .map((n) => (n.participant_id === me.id ? 'Tú' : (names.get(n.participant_id) ?? '—')))
      .sort((a, b) => (a === 'Tú' ? -1 : b === 'Tú' ? 1 : a.localeCompare(b, 'es')))
  const canDelete = selected.status === 'draft' || selected.status === 'nominations_open'
  const pendingPerCategory = (id: string) =>
    all.filter((n) => n.category_id === id && n.status === 'pending').length

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto] sm:items-end">
        <SelectField
          label="Categoría"
          value={selected.id}
          onChange={(event) => {
            setCategoryId(event.target.value)
          }}
        >
          {allCategories.map((category) => {
            const pending = pendingPerCategory(category.id)
            return (
              <option key={category.id} value={category.id}>
                {category.name} · {categoryStatusLabels[category.status]}
                {pending > 0 ? ` · ${pending} pendientes` : ''}
              </option>
            )
          })}
        </SelectField>
        <Button
          variant="secondary"
          onClick={() => {
            setDialog({ kind: 'add', category: selected })
          }}
        >
          + Añadir nominado
        </Button>
        <Button
          disabled={pendingCount === 0}
          loading={approveAll.isPending}
          onClick={() => {
            approveAll.mutate(selected.id)
          }}
        >
          Aprobar pendientes ({pendingCount})
        </Button>
      </div>
      <ErrorAlert error={setStatus.error ?? approveAll.error} />

      <div ref={titleRef} className="border-night-600 scroll-mt-4 border-b pb-3">
        <p className="text-xs tracking-wide text-stone-500 uppercase">
          Categoría {selectedIndex + 1} de {allCategories.length} ·{' '}
          {categoryStatusLabels[selected.status]}
        </p>
        <h2 className="font-display text-gold-300 text-3xl break-words sm:text-4xl">
          {selected.name}
        </h2>
      </div>

      <div role="group" aria-label="Filtrar por estado" className="flex flex-wrap gap-2">
        {filters
          .filter((option) => option !== 'merged' || filter === 'merged' || countOf('merged') > 0)
          .map((option) => (
            <Button
              key={option}
              size="sm"
              variant={filter === option ? 'primary' : 'secondary'}
              aria-pressed={filter === option}
              onClick={() => {
                setFilter(option)
              }}
            >
              {filterLabels[option]} ({countOf(option)})
            </Button>
          ))}
      </div>

      <p className="text-xs text-stone-500">
        <strong className="text-stone-400">Rechazar</strong> lo saca de la votación pero lo conserva
        con sus nominaciones (puedes volver a aprobarlo).{' '}
        <strong className="text-stone-400">Borrar</strong> lo elimina para siempre junto con sus
        nominaciones, y solo se puede mientras la categoría está en borrador o con nominaciones
        abiertas.
      </p>
      <p className="text-xs text-stone-500">
        <strong className="text-stone-400">Si gana, cuenta para</strong> vincula un texto, imagen o
        vídeo con uno o varios miembros (por ejemplo, una pareja): si gana, cada uno suma el premio
        en el podio y en los premios curiosos. Puedes cambiarlo en cualquier fase.
      </p>

      {visible.length === 0 ? (
        <EmptyState
          title={filter === 'all' ? 'Sin nominados todavía' : 'No hay nominados con este filtro'}
        />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {visible.map((nominee) => {
            const merged = nominee.merged_into_id
              ? all.find((n) => n.id === nominee.merged_into_id)
              : null
            const nominators = nominatorsOf(nominee.id)
            return (
              <li key={nominee.id}>
                <Card
                  className={`flex h-full flex-col gap-3 ${nominee.status === 'rejected' ? 'opacity-60' : ''}`}
                >
                  <div className="flex items-start gap-3">
                    {nominee.kind === 'participant' && <Avatar name={nominee.name} size="sm" />}
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold break-words">{nominee.name}</p>
                      <p className="text-xs text-stone-500">
                        {nomineeKindLabels[nominee.kind]} · {nominators.length}{' '}
                        {nominators.length === 1 ? 'nominación' : 'nominaciones'}
                        {nominee.created_by &&
                          ` · propuesto por ${nominee.created_by === me.id ? 'ti' : (names.get(nominee.created_by) ?? '—')}`}
                      </p>
                      {nominators.length > 0 && (
                        <p className="mt-1 text-xs text-stone-400">
                          Nominado por: {nominators.join(', ')}
                        </p>
                      )}
                    </div>
                    <Badge tone={statusTone[nominee.status]}>
                      {merged ? 'Fusionado' : nomineeStatusLabels[nominee.status]}
                    </Badge>
                  </div>
                  <MediaView kind={nominee.kind} url={nominee.media_url} title={nominee.name} />
                  {nominee.kind !== 'participant' && !merged && (
                    <LinkedMembers
                      linkedIds={
                        (link.isPending && link.variables.id === nominee.id
                          ? link.variables.participantIds
                          : nominee.linked_participant_ids) ?? []
                      }
                      participants={participants.data ?? []}
                      disabled={link.isPending}
                      error={link.variables?.id === nominee.id ? link.error : null}
                      onChange={(participantIds) => {
                        link.mutate({ id: nominee.id, participantIds })
                      }}
                    />
                  )}
                  {merged ? (
                    <p className="text-sm text-stone-400">Fusionado en «{merged.name}».</p>
                  ) : (
                    <div
                      className={`flex flex-wrap gap-1 ${nominee.kind === 'participant' ? 'mt-auto' : ''}`}
                    >
                      {nominee.status !== 'approved' && (
                        <Button
                          size="sm"
                          disabled={setStatus.isPending}
                          onClick={() => {
                            setStatus.mutate({ id: nominee.id, status: 'approved' })
                          }}
                        >
                          Aprobar
                        </Button>
                      )}
                      {nominee.status !== 'rejected' && (
                        <Button
                          size="sm"
                          variant="secondary"
                          title="Lo saca de la votación sin borrarlo; puedes volver a aprobarlo"
                          disabled={setStatus.isPending}
                          onClick={() => {
                            setStatus.mutate({ id: nominee.id, status: 'rejected' })
                          }}
                        >
                          Rechazar
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          merge.reset()
                          setMergeTarget('')
                          setDialog({ kind: 'merge', nominee })
                        }}
                      >
                        Fusionar
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setDialog({ kind: 'edit', nominee })
                        }}
                      >
                        Editar
                      </Button>
                      {canDelete && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-red-300"
                          title="Lo elimina para siempre con sus nominaciones"
                          onClick={() => {
                            remove.reset()
                            setDialog({ kind: 'delete', nominee })
                          }}
                        >
                          Borrar
                        </Button>
                      )}
                    </div>
                  )}
                </Card>
              </li>
            )
          })}
        </ul>
      )}

      <nav className="border-night-600 flex items-center justify-between gap-3 border-t pt-4">
        <Button
          variant="secondary"
          disabled={!previous}
          onClick={() => {
            if (previous) goTo(previous)
          }}
        >
          ← {previous ? previous.name : 'Anterior'}
        </Button>
        <span className="text-xs text-stone-500">
          {selectedIndex + 1} / {allCategories.length}
        </span>
        <Button
          variant="secondary"
          disabled={!next}
          onClick={() => {
            if (next) goTo(next)
          }}
        >
          {next ? next.name : 'Siguiente'} →
        </Button>
      </nav>

      <Modal
        open={dialog?.kind === 'add' || dialog?.kind === 'edit'}
        title={dialog?.kind === 'edit' ? 'Editar nominado' : `Añadir a «${selected.name}»`}
        onClose={() => {
          setDialog(null)
        }}
      >
        {dialog?.kind === 'add' && (
          <AddNomineeForm
            category={dialog.category}
            onDone={() => {
              setDialog(null)
            }}
          />
        )}
        {dialog?.kind === 'edit' && (
          <EditNomineeForm
            nominee={dialog.nominee}
            onDone={() => {
              setDialog(null)
            }}
          />
        )}
      </Modal>

      <ConfirmDialog
        open={dialog?.kind === 'merge'}
        title="Fusionar duplicado"
        confirmLabel="Fusionar"
        loading={merge.isPending}
        onCancel={() => {
          setDialog(null)
        }}
        onConfirm={() => {
          if (dialog?.kind === 'merge' && mergeTarget) {
            merge.mutate({ source: dialog.nominee.id, target: mergeTarget })
          }
        }}
      >
        <p>
          «{dialog?.kind === 'merge' && dialog.nominee.name}» desaparecerá y sus nominaciones y
          votos pasarán al nominado que elijas.
        </p>
        <SelectField
          label="Conservar"
          value={mergeTarget}
          onChange={(event) => {
            setMergeTarget(event.target.value)
          }}
        >
          <option value="">Elige el nominado que se queda…</option>
          {inCategory
            .filter(
              (n) => dialog?.kind === 'merge' && n.id !== dialog.nominee.id && !n.merged_into_id,
            )
            .map((n) => (
              <option key={n.id} value={n.id}>
                {n.name} ({nomineeStatusLabels[n.status]})
              </option>
            ))}
        </SelectField>
        <ErrorAlert error={merge.error} />
      </ConfirmDialog>

      <ConfirmDialog
        open={dialog?.kind === 'delete'}
        title="Borrar nominado"
        confirmLabel="Borrar"
        danger
        loading={remove.isPending}
        onCancel={() => {
          setDialog(null)
        }}
        onConfirm={() => {
          if (dialog?.kind === 'delete') remove.mutate(dialog.nominee)
        }}
      >
        <p>
          Se borrará «{dialog?.kind === 'delete' && dialog.nominee.name}» con sus nominaciones. Si
          solo quieres sacarlo de la votación sin perder nada, usa «Rechazar»: podrás volver a
          aprobarlo cuando quieras.
        </p>
        <ErrorAlert error={remove.error} />
      </ConfirmDialog>
    </div>
  )
}
