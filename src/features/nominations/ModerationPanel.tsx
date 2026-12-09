import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState, type SubmitEvent } from 'react'
import type { CategoryRow, NomineeRow } from '@/lib/database.types'
import {
  Alert,
  Avatar,
  Badge,
  Button,
  Card,
  Checkbox,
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

type Dialog =
  | { kind: 'add'; category: CategoryRow }
  | { kind: 'edit'; nominee: NomineeRow }
  | { kind: 'merge'; nominee: NomineeRow }
  | { kind: 'delete'; nominee: NomineeRow }
  | null

export function ModerationPanel() {
  const queryClient = useQueryClient()
  const edition = useCurrentEdition()
  const editionId = edition.data?.id
  const categories = useCategories(editionId)
  const nominees = useNominees(editionId)
  const nominations = useNominations(editionId)
  const participants = useParticipants()
  const [categoryId, setCategoryId] = useState('')
  const [onlyPending, setOnlyPending] = useState(false)
  const [dialog, setDialog] = useState<Dialog>(null)
  const [mergeTarget, setMergeTarget] = useState('')

  const refresh = () => queryClient.invalidateQueries({ queryKey: keys.all })
  const setStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: NomineeRow['status'] }) =>
      updateNominee(id, { status }),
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

  const selected = allCategories.find((c) => c.id === categoryId) ?? allCategories[0]
  if (!selected) return null
  const all = nominees.data ?? []
  const inCategory = all.filter((n) => n.category_id === selected.id)
  const visible = onlyPending ? inCategory.filter((n) => n.status === 'pending') : inCategory
  const pendingCount = inCategory.filter((n) => n.status === 'pending').length
  const names = new Map((participants.data ?? []).map((p) => [p.id, p.display_name]))
  const nominationCount = (id: string) =>
    (nominations.data ?? []).filter((n) => n.nominee_id === id).length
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
      <Checkbox
        label="Ver solo pendientes"
        checked={onlyPending}
        onChange={(event) => {
          setOnlyPending(event.target.checked)
        }}
      />
      <ErrorAlert error={setStatus.error ?? approveAll.error} />

      {visible.length === 0 ? (
        <EmptyState icon="🗳️" title={onlyPending ? 'Nada pendiente' : 'Sin nominados todavía'} />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {visible.map((nominee) => {
            const merged = nominee.merged_into_id
              ? all.find((n) => n.id === nominee.merged_into_id)
              : null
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
                        {nomineeKindLabels[nominee.kind]} · {nominationCount(nominee.id)}{' '}
                        nominaciones
                        {nominee.created_by &&
                          ` · propuesto por ${names.get(nominee.created_by) ?? '—'}`}
                      </p>
                    </div>
                    <Badge tone={statusTone[nominee.status]}>
                      {merged ? 'Fusionado' : nomineeStatusLabels[nominee.status]}
                    </Badge>
                  </div>
                  <MediaView kind={nominee.kind} url={nominee.media_url} title={nominee.name} />
                  {merged ? (
                    <p className="text-sm text-stone-400">Fusionado en «{merged.name}».</p>
                  ) : (
                    <div className="mt-auto flex flex-wrap gap-1">
                      {nominee.status !== 'approved' && (
                        <Button
                          size="sm"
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
                          onClick={() => {
                            setStatus.mutate({ id: nominee.id, status: 'rejected' })
                          }}
                        >
                          Retirar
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
          if (dialog?.kind === 'delete') remove.mutate(dialog.nominee.id)
        }}
      >
        <p>
          Se borrará «{dialog?.kind === 'delete' && dialog.nominee.name}» con sus nominaciones. Si
          solo quieres sacarlo de la votación, usa «Retirar».
        </p>
        <ErrorAlert error={remove.error} />
      </ConfirmDialog>
    </div>
  )
}
