import { useEffect, useMemo } from 'react'
import { useLocation } from 'react-router'
import type { ParticipantRow } from '@/lib/database.types'
import { useMe } from '@/features/participants'
import {
  Avatar,
  Badge,
  Card,
  CardTitle,
  EmptyState,
  ErrorAlert,
  PageHeader,
  PageLoader,
} from '@/shared/components'
import {
  useActiveEdition,
  useCategories,
  useNominations,
  useNominees,
  useParticipants,
  useParticipation,
  useVotes,
} from '@/shared/data/queries'
import { formatPercent } from '@/shared/lib/format'
import { computeCuriousAwards } from './lib/awards'
import {
  computeCategoryResult,
  computeMemberParticipation,
  computeParticipation,
  mostRepeatedNominees,
  type CategoryResult,
} from './lib/results'
import { ResultChart } from './ResultChart'

const REFRESH_MS = 20_000

function ProgressBar({ value, tone = 'gold' }: { value: number; tone?: 'gold' | 'green' }) {
  return (
    <div className="bg-night-900 h-2 overflow-hidden rounded-full">
      <div
        className={`h-full rounded-full ${tone === 'gold' ? 'bg-gold-500' : 'bg-emerald-500'}`}
        style={{ width: `${Math.round(value * 100)}%` }}
      />
    </div>
  )
}

function Names({ people }: { people: ParticipantRow[] }) {
  return <>{people.map((p) => p.display_name).join(', ')}</>
}

function ResultCard({
  result,
  participants,
}: {
  result: CategoryResult
  participants: Map<string, string>
}) {
  return (
    <Card id={result.category.slug} className="scroll-mt-20 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <CardTitle>{result.category.name}</CardTitle>
        <div className="flex gap-2">
          {result.tie && <Badge tone="amber">Empate</Badge>}
          <Badge>{result.total} votos</Badge>
        </div>
      </div>
      {result.winners.length > 0 ? (
        <p className="text-lg">
          🏆{' '}
          <span className="text-gold-300 font-semibold">
            {result.winners.map((w) => w.name).join(' y ')}
          </span>
        </p>
      ) : (
        <p className="text-stone-400">Nadie votó en esta categoría.</p>
      )}
      {result.total > 0 && <ResultChart result={result} />}
      {result.total > 0 && (
        <details className="text-sm">
          <summary className="cursor-pointer text-stone-400 hover:text-stone-200">
            Quién votó qué
          </summary>
          <ul className="mt-2 space-y-1">
            {result.entries
              .filter((entry) => entry.votes > 0)
              .map((entry) => (
                <li key={entry.nominee.id}>
                  <span className="text-stone-200">{entry.nominee.name}:</span>{' '}
                  <span className="text-stone-400">
                    {entry.voterIds.map((id) => participants.get(id) ?? '—').join(', ')}
                  </span>
                </li>
              ))}
          </ul>
        </details>
      )}
    </Card>
  )
}

export function StatsPage() {
  const me = useMe()
  const location = useLocation()
  const edition = useActiveEdition()
  const editionId = edition.data?.id
  const categories = useCategories(editionId)
  const nominees = useNominees(editionId)
  const nominations = useNominations(editionId)
  const votes = useVotes(editionId, REFRESH_MS)
  const participation = useParticipation(editionId, REFRESH_MS)
  const participants = useParticipants()

  const data = useMemo(() => {
    const people = participants.data ?? []
    const cats = categories.data ?? []
    const byCategory = computeParticipation(cats, people, participation.data ?? [])
    const results = cats
      .filter((c) => c.status === 'revealed')
      .map((c) => computeCategoryResult(c, nominees.data ?? [], votes.data ?? []))
    return {
      byCategory,
      members: computeMemberParticipation(byCategory, people),
      results,
      awards: computeCuriousAwards({
        results,
        votes: votes.data ?? [],
        nominations: nominations.data ?? [],
        participants: people,
      }),
      repeated: mostRepeatedNominees(nominees.data ?? [], nominations.data ?? []),
      names: new Map(people.map((p) => [p.id, p.display_name])),
    }
  }, [
    participants.data,
    categories.data,
    participation.data,
    nominees.data,
    votes.data,
    nominations.data,
  ])

  // Al llegar con #categoria (desde "Ver resultados"), baja hasta ella cuando haya datos
  const ready = Boolean(votes.data && categories.data)
  useEffect(() => {
    if (!ready || !location.hash) return
    document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView()
  }, [ready, location.hash])

  const loading =
    edition.isPending ||
    (Boolean(editionId) &&
      (categories.isPending || nominees.isPending || votes.isPending || participants.isPending))
  if (loading) return <PageLoader />
  const error =
    edition.error ??
    categories.error ??
    nominees.error ??
    votes.error ??
    participants.error ??
    participation.error
  if (error) return <ErrorAlert error={error} />
  if (!edition.data) return <EmptyState title="No hay ninguna edición activa" />

  const { byCategory, members, results, awards, repeated, names } = data
  const totalSlots = byCategory.length * (participants.data?.length ?? 0)
  const totalVotes = byCategory.reduce((sum, c) => sum + c.voted.length, 0)
  const nobody = members.filter((m) => m.total > 0 && m.voted === 0)

  return (
    <section className="space-y-8">
      <PageHeader title="Estadísticas" subtitle={edition.data.name} />

      <div className="space-y-4">
        <h2 className="font-display text-gold-300 text-2xl">Participación</h2>
        {byCategory.length === 0 ? (
          <EmptyState icon="📊" title="Aún no ha empezado la votación" />
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-3">
              <Card>
                <p className="text-sm text-stone-400">Participación total</p>
                <p className="text-gold-300 text-3xl font-semibold">
                  {formatPercent(totalSlots ? totalVotes / totalSlots : 0)}
                </p>
                <p className="text-xs text-stone-500">
                  {totalVotes} votos de {totalSlots} posibles
                </p>
              </Card>
              <Card>
                <p className="text-sm text-stone-400">Han votado todo</p>
                <p className="text-3xl font-semibold text-emerald-300">
                  {members.filter((m) => m.total > 0 && m.voted === m.total).length}
                </p>
                <p className="text-xs text-stone-500">de {members.length} miembros</p>
              </Card>
              <Card>
                <p className="text-sm text-stone-400">No han votado nada</p>
                <p className="text-3xl font-semibold text-amber-300">{nobody.length}</p>
                <p className="truncate text-xs text-stone-500">
                  <Names people={nobody.map((m) => m.participant)} />
                </p>
              </Card>
            </div>

            <Card className="space-y-4">
              <CardTitle>Por categoría</CardTitle>
              <ul className="space-y-4">
                {byCategory.map(({ category, voted, missing, rate }) => (
                  <li key={category.id} className="space-y-1">
                    <div className="flex justify-between gap-3 text-sm">
                      <span>{category.name}</span>
                      <span className="text-stone-400">
                        {voted.length}/{voted.length + missing.length} · {formatPercent(rate)}
                      </span>
                    </div>
                    <ProgressBar value={rate} tone={rate === 1 ? 'green' : 'gold'} />
                    {missing.length > 0 && (
                      <details className="text-xs">
                        <summary className="cursor-pointer text-stone-500 hover:text-stone-300">
                          Faltan {missing.length}
                        </summary>
                        <p className="mt-1 text-stone-400">
                          <Names people={missing} />
                        </p>
                      </details>
                    )}
                  </li>
                ))}
              </ul>
            </Card>

            <Card className="space-y-3">
              <CardTitle>Por miembro</CardTitle>
              <ul className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
                {members.map(({ participant, voted, total }) => (
                  <li key={participant.id} className="flex items-center gap-3">
                    <Avatar name={participant.display_name} size="sm" />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex justify-between text-sm">
                        <span className={participant.id === me.id ? 'text-gold-300' : ''}>
                          {participant.display_name}
                        </span>
                        <span className="text-stone-400">
                          {voted}/{total}
                        </span>
                      </div>
                      <ProgressBar
                        value={total ? voted / total : 0}
                        tone={voted === total ? 'green' : 'gold'}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          </>
        )}
      </div>

      <div className="space-y-4">
        <h2 className="font-display text-gold-300 text-2xl">Resultados</h2>
        {results.length === 0 ? (
          <EmptyState icon="✉️" title="Todavía no se ha revelado ningún premio">
            Los resultados aparecerán aquí a medida que se abran los sobres en la gala.
          </EmptyState>
        ) : (
          results.map((result) => (
            <ResultCard key={result.category.id} result={result} participants={names} />
          ))
        )}
      </div>

      {awards.length > 0 && (
        <div className="space-y-4">
          <h2 className="font-display text-gold-300 text-2xl">Premios curiosos</h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {awards.map((award) => (
              <li key={award.id}>
                <Card className="h-full">
                  <p className="text-3xl" aria-hidden>
                    {award.emoji}
                  </p>
                  <p className="font-display text-gold-300 mt-2 text-lg">{award.title}</p>
                  <p className="text-xs text-stone-500">{award.description}</p>
                  <p className="mt-3 font-semibold">{award.winners.join(', ')}</p>
                  <p className="text-sm text-stone-400">{award.detail}</p>
                </Card>
              </li>
            ))}
          </ul>
        </div>
      )}

      {repeated.length > 0 && (
        <Card className="space-y-3">
          <CardTitle>Nominados en varias categorías</CardTitle>
          <ul className="divide-night-700 divide-y">
            {repeated.map((item) => (
              <li key={item.participantId ?? item.name} className="flex items-center gap-3 py-2">
                {item.participantId && <Avatar name={item.name} size="sm" />}
                <span className="flex-1">{item.name}</span>
                <Badge tone="purple">{item.categories} categorías</Badge>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </section>
  )
}
