import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router'
import type { CategoryRow, NomineeRow, VoteRow } from '@/lib/database.types'
import { CategoryStatusBadge } from '@/features/categories'
import { useMe } from '@/features/participants'
import { Card, EmptyState, ErrorAlert, PageHeader, PageLoader } from '@/shared/components'
import { keys, useActiveEdition, useCategories, useNominees, useVotes } from '@/shared/data/queries'
import { castVote } from './api'
import { votableNominees } from './lib/votable'
import { VoteCategory } from './VoteCategory'

function OpenCategory({
  category,
  nominees,
  myVote,
  meId,
}: {
  category: CategoryRow
  nominees: NomineeRow[]
  myVote: VoteRow | undefined
  meId: string
}) {
  const queryClient = useQueryClient()
  const vote = useMutation({
    mutationFn: (nomineeId: string) => castVote(category.id, meId, nomineeId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.all }),
  })
  return (
    <VoteCategory
      key={myVote?.nominee_id ?? 'none'}
      category={category}
      nominees={nominees}
      myParticipantId={meId}
      currentNomineeId={myVote?.nominee_id ?? null}
      saving={vote.isPending}
      error={vote.error}
      onVote={(nomineeId) => {
        vote.mutate(nomineeId)
      }}
    />
  )
}

export function VotingPage() {
  const me = useMe()
  const edition = useActiveEdition()
  const editionId = edition.data?.id
  const categories = useCategories(editionId)
  const nominees = useNominees(editionId)
  const votes = useVotes(editionId)

  const loading =
    edition.isPending ||
    (Boolean(editionId) && (categories.isPending || nominees.isPending || votes.isPending))
  if (loading) return <PageLoader />
  const error = edition.error ?? categories.error ?? nominees.error ?? votes.error
  if (error) return <ErrorAlert error={error} />

  const all = categories.data ?? []
  const open = all.filter((c) => c.status === 'voting_open')
  const finished = all.filter((c) => c.status === 'closed' || c.status === 'revealed')
  const myVotes = new Map(
    (votes.data ?? []).filter((v) => v.participant_id === me.id).map((v) => [v.category_id, v]),
  )
  const nomineeName = new Map((nominees.data ?? []).map((n) => [n.id, n.name]))
  const votedOpen = open.filter((c) => myVotes.has(c.id)).length

  return (
    <section className="space-y-6">
      <PageHeader
        title="Votar"
        subtitle="Un voto por categoría. Puedes cambiarlo hasta que el admin cierre la votación. Los resultados se verán en la gala."
      />

      {open.length === 0 ? (
        <EmptyState icon="🗳️" title="La votación no está abierta">
          {all.some((c) => c.status === 'nominations_open') ? (
            <>
              Ahora toca nominar.{' '}
              <Link to="/nominar" className="text-gold-400 underline">
                Ir a nominaciones
              </Link>
            </>
          ) : (
            'Cuando el admin abra la votación podrás votar aquí.'
          )}
        </EmptyState>
      ) : (
        <>
          <Card className="sticky top-14 z-[5] space-y-3 backdrop-blur">
            <div className="flex items-center justify-between gap-3 text-sm">
              <span>
                Has votado <strong className="text-gold-300">{votedOpen}</strong> de {open.length}{' '}
                categorías
              </span>
              {votedOpen === open.length && <span>🎉 ¡Todo votado!</span>}
            </div>
            <div className="bg-night-900 h-2 overflow-hidden rounded-full">
              <div
                className="bg-gold-500 h-full rounded-full transition-all"
                style={{ width: `${(votedOpen / open.length) * 100}%` }}
              />
            </div>
            <nav aria-label="Categorías" className="flex gap-1 overflow-x-auto pb-1">
              {open.map((category) => (
                <a
                  key={category.id}
                  href={`#${category.slug}`}
                  className={`rounded-full px-3 py-1 text-xs whitespace-nowrap ${
                    myVotes.has(category.id)
                      ? 'bg-emerald-900/60 text-emerald-200'
                      : 'bg-night-700 text-stone-300'
                  }`}
                >
                  {myVotes.has(category.id) ? '✓ ' : ''}
                  {category.name}
                </a>
              ))}
            </nav>
          </Card>
          {open.map((category) => (
            <OpenCategory
              key={category.id}
              category={category}
              nominees={votableNominees(nominees.data ?? [], category.id)}
              myVote={myVotes.get(category.id)}
              meId={me.id}
            />
          ))}
        </>
      )}

      {finished.length > 0 && (
        <div className="space-y-3">
          <h2 className="font-display text-gold-300 text-xl">Votaciones cerradas</h2>
          <ul className="space-y-2">
            {finished.map((category) => {
              const vote = myVotes.get(category.id)
              return (
                <li key={category.id}>
                  <Card className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold">{category.name}</p>
                      <p className="text-sm text-stone-400">
                        {vote
                          ? `Tu voto: ${nomineeName.get(vote.nominee_id) ?? '—'}`
                          : 'No votaste'}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <CategoryStatusBadge status={category.status} />
                      {category.status === 'revealed' && (
                        <Link
                          to={`/estadisticas#${category.slug}`}
                          className="text-gold-400 text-sm underline"
                        >
                          Ver resultados
                        </Link>
                      )}
                    </div>
                  </Card>
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </section>
  )
}
