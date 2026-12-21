import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState, type SubmitEvent } from 'react'
import type {
  CategoryRow,
  EditionRow,
  NominationRow,
  NomineeRow,
  ParticipantRow,
} from '@/lib/database.types'
import { useMe } from '@/features/participants'
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardTitle,
  EmptyState,
  ErrorAlert,
  MediaView,
  PageHeader,
  PageLoader,
} from '@/shared/components'
import {
  keys,
  useCurrentEdition,
  useCategories,
  useNominations,
  useNominees,
  useParticipants,
} from '@/shared/data/queries'
import { nomineeKindLabels } from '@/shared/lib/labels'
import { proposeNominee, supportNominee, withdrawNomination } from './api'
import { emptyDraft, validateDraft, type NomineeDraft } from './lib/draft'
import { NomineeFields } from './NomineeFields'

function NomineeLine({ nominee }: { nominee: NomineeRow }) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      {nominee.kind === 'participant' ? (
        <Avatar name={nominee.name} size="sm" />
      ) : (
        <span aria-hidden className="text-lg">
          {nominee.kind === 'video' ? '🎬' : nominee.kind === 'image' ? '🖼️' : '💬'}
        </span>
      )}
      <span className="truncate">{nominee.name}</span>
    </span>
  )
}

function CategoryNominations({
  edition,
  category,
  nominees,
  myNominations,
  participants,
}: {
  edition: EditionRow
  category: CategoryRow
  nominees: NomineeRow[]
  myNominations: NominationRow[]
  participants: ParticipantRow[]
}) {
  const queryClient = useQueryClient()
  const firstKind = category.allowed_kinds[0] ?? 'text'
  const [draft, setDraft] = useState<NomineeDraft>(() => emptyDraft(firstKind))
  const [formError, setFormError] = useState<string | null>(null)
  const [showForm, setShowForm] = useState(false)

  const refresh = () => queryClient.invalidateQueries({ queryKey: keys.all })
  const propose = useMutation({
    mutationFn: () => proposeNominee(category.id, draft),
    onSuccess: async () => {
      setDraft(emptyDraft(draft.kind))
      setShowForm(false)
      await refresh()
    },
  })
  const support = useMutation({ mutationFn: supportNominee, onSuccess: refresh })
  const remove = useMutation({ mutationFn: withdrawNomination, onSuccess: refresh })

  const limit = category.nominations_limit ?? edition.nominations_per_category
  const used = myNominations.length
  const reachedLimit = limit !== null && used >= limit
  const mineIds = new Set(myNominations.map((n) => n.nominee_id))
  const byId = new Map(nominees.map((n) => [n.id, n]))
  const others = nominees.filter(
    (n) => n.status === 'approved' && !n.merged_into_id && !mineIds.has(n.id),
  )

  const onSubmit = (event: SubmitEvent) => {
    event.preventDefault()
    const problem = validateDraft(draft)
    setFormError(problem)
    if (!problem) propose.mutate()
  }

  return (
    <Card className="space-y-4">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle>{category.name}</CardTitle>
          {limit !== null && (
            <Badge tone={reachedLimit ? 'amber' : 'blue'}>
              {used} de {limit} nominaciones
            </Badge>
          )}
        </div>
        {category.description && (
          <p className="mt-1 text-sm text-stone-400">{category.description}</p>
        )}
        <p className="mt-1 text-xs text-stone-500">
          Se puede nominar: {category.allowed_kinds.map((k) => nomineeKindLabels[k]).join(', ')}
        </p>
      </div>

      {myNominations.length > 0 && (
        <div>
          <h3 className="mb-2 text-sm font-semibold text-stone-300">Tus nominaciones</h3>
          <ul className="space-y-2">
            {myNominations.map((nomination) => {
              const nominee = byId.get(nomination.nominee_id)
              return (
                <li
                  key={nomination.id}
                  className="bg-night-900 flex items-center justify-between gap-2 rounded-lg px-3 py-2"
                >
                  {nominee ? <NomineeLine nominee={nominee} /> : <span>Nominado</span>}
                  <span className="flex shrink-0 items-center gap-2">
                    {nominee?.status === 'approved' ? (
                      <Badge tone="green">Aprobado</Badge>
                    ) : nominee?.status === 'rejected' ? (
                      <Badge tone="red">Rechazado</Badge>
                    ) : (
                      <Badge tone="amber">Pendiente de revisión</Badge>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label="Quitar nominación"
                      loading={remove.isPending && remove.variables === nomination.id}
                      onClick={() => {
                        remove.mutate(nomination.id)
                      }}
                    >
                      ✕
                    </Button>
                  </span>
                </li>
              )
            })}
          </ul>
        </div>
      )}

      {others.length > 0 && (
        <div>
          <h3 className="mb-2 text-sm font-semibold text-stone-300">Ya nominados por el grupo</h3>
          <ul className="grid gap-2 sm:grid-cols-2">
            {others.map((nominee) => (
              <li key={nominee.id} className="bg-night-900 space-y-2 rounded-lg p-3">
                <div className="flex items-center justify-between gap-2">
                  <NomineeLine nominee={nominee} />
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={reachedLimit}
                    loading={support.isPending && support.variables.id === nominee.id}
                    onClick={() => {
                      support.mutate(nominee)
                    }}
                  >
                    Sumarme
                  </Button>
                </div>
                <MediaView kind={nominee.kind} url={nominee.media_url} title={nominee.name} />
              </li>
            ))}
          </ul>
        </div>
      )}

      <ErrorAlert error={support.error ?? remove.error} />

      {reachedLimit ? (
        <p className="text-sm text-stone-400">
          Has usado todas tus nominaciones. Quita una para proponer otra.
        </p>
      ) : showForm ? (
        <form onSubmit={onSubmit} className="border-night-600 space-y-3 rounded-lg border p-3">
          <NomineeFields
            draft={draft}
            allowedKinds={category.allowed_kinds}
            participants={participants}
            onChange={setDraft}
          />
          {formError && <ErrorAlert error={{ message: formError }} />}
          <ErrorAlert error={propose.error} />
          <div className="flex justify-end gap-2">
            <Button
              variant="ghost"
              onClick={() => {
                setShowForm(false)
              }}
            >
              Cancelar
            </Button>
            <Button type="submit" loading={propose.isPending}>
              Nominar
            </Button>
          </div>
        </form>
      ) : (
        <Button
          variant="secondary"
          onClick={() => {
            propose.reset()
            setShowForm(true)
          }}
        >
          + Proponer nominado
        </Button>
      )}
    </Card>
  )
}

export function NominationsPage() {
  const me = useMe()
  const edition = useCurrentEdition()
  const editionId = edition.data?.id
  const categories = useCategories(editionId)
  const nominees = useNominees(editionId)
  const nominations = useNominations(editionId)
  const participants = useParticipants()

  const loading =
    edition.isPending ||
    (Boolean(editionId) &&
      (categories.isPending ||
        nominees.isPending ||
        nominations.isPending ||
        participants.isPending))
  if (loading) return <PageLoader />
  const error =
    edition.error ?? categories.error ?? nominees.error ?? nominations.error ?? participants.error
  if (error) return <ErrorAlert error={error} />

  // Las categorías de «todos los miembros» no se nominan: solo se votan
  const open = (categories.data ?? []).filter(
    (c) => c.status === 'nominations_open' && !c.all_members,
  )
  const onlyAllMembers = (categories.data ?? []).some((c) => c.all_members)
  const currentEdition = edition.data

  return (
    <section className="space-y-6">
      <PageHeader
        title="Nominaciones"
        subtitle="Propón a quién o qué merece cada premio. El admin revisa las propuestas nuevas antes de la votación."
      />
      {!currentEdition || open.length === 0 ? (
        onlyAllMembers ? (
          <EmptyState title="Aquí no hay nada que nominar">
            En los premios de esta gala todos los miembros son candidatos. Solo tendrás que votar.
          </EmptyState>
        ) : (
          <EmptyState title="Todavía no hay categorías">
            El admin está preparando los premios. Vuelve en un rato.
          </EmptyState>
        )
      ) : (
        open.map((category) => (
          <CategoryNominations
            key={category.id}
            edition={currentEdition}
            category={category}
            nominees={(nominees.data ?? []).filter((n) => n.category_id === category.id)}
            myNominations={(nominations.data ?? []).filter(
              (n) => n.category_id === category.id && n.participant_id === me.id,
            )}
            participants={participants.data ?? []}
          />
        ))
      )}
    </section>
  )
}
