import { Link } from 'react-router'
import type { EditionRow } from '@/lib/database.types'
import { useAuth, useMe } from '@/features/participants'
import { computeParticipation } from '@/features/stats/lib/results'
import { Badge, Card, Countdown, EmptyState, ErrorAlert, PageLoader } from '@/shared/components'
import {
  useActiveEdition,
  useCategories,
  useNominations,
  useParticipants,
  useParticipation,
  useVotes,
} from '@/shared/data/queries'
import { plural } from '@/shared/lib/format'
import { phaseLabels } from '@/shared/lib/labels'

function nextDeadline(edition: EditionRow): { to: string; label: string } | null {
  const candidates: [string | null, string][] = {
    setup: [[edition.nominations_open_at, 'Las nominaciones abren en']],
    nominations: [[edition.nominations_close_at, 'Las nominaciones cierran en']],
    voting: [[edition.voting_close_at, 'La votación cierra en']],
    gala: [[edition.gala_at, 'La gala empieza en']],
    closed: [],
  }[edition.phase] as [string | null, string][]
  const future = candidates.find(([date]) => date && new Date(date).getTime() > Date.now())
  return future?.[0] ? { to: future[0], label: future[1] } : null
}

function ActionCard({
  to,
  emoji,
  title,
  children,
  highlight = false,
}: {
  to: string
  emoji: string
  title: string
  children: React.ReactNode
  highlight?: boolean
}) {
  return (
    <Link to={to} className="group block">
      <Card
        className={`h-full transition-colors ${highlight ? 'border-gold-600 bg-gold-500/10' : ''} group-hover:border-gold-500`}
      >
        <p className="text-3xl" aria-hidden>
          {emoji}
        </p>
        <p className="font-display text-gold-300 mt-2 text-xl">{title}</p>
        <div className="mt-1 text-sm text-stone-400">{children}</div>
      </Card>
    </Link>
  )
}

export function HomePage() {
  const me = useMe()
  const { isAdmin } = useAuth()
  const edition = useActiveEdition()
  const editionId = edition.data?.id
  const categories = useCategories(editionId)
  const votes = useVotes(editionId)
  const nominations = useNominations(editionId)
  const participants = useParticipants()
  const participation = useParticipation(editionId)

  if (edition.isPending || (editionId && categories.isPending)) return <PageLoader />
  const error = edition.error ?? categories.error
  if (error) return <ErrorAlert error={error} />

  const greeting = (
    <h1 className="font-display text-gold-400 text-3xl sm:text-4xl">Hola, {me.display_name} 👋</h1>
  )

  if (!edition.data) {
    return (
      <section className="space-y-6">
        {greeting}
        <EmptyState icon="🏆" title="Todavía no hay ninguna edición en marcha">
          {isAdmin ? (
            <Link to="/admin" className="text-gold-400 underline">
              Crea la edición de este año
            </Link>
          ) : (
            'El admin la abrirá pronto.'
          )}
        </EmptyState>
      </section>
    )
  }

  const all = categories.data ?? []
  const nominationsOpen = all.filter((c) => c.status === 'nominations_open')
  const votingOpen = all.filter((c) => c.status === 'voting_open')
  const revealed = all.filter((c) => c.status === 'revealed')
  const myVotes = new Set(
    (votes.data ?? []).filter((v) => v.participant_id === me.id).map((v) => v.category_id),
  )
  const votedOpen = votingOpen.filter((c) => myVotes.has(c.id)).length
  const myNominations = (nominations.data ?? []).filter((n) => n.participant_id === me.id).length
  const pendingVoters = computeParticipation(
    votingOpen,
    participants.data ?? [],
    participation.data ?? [],
  )
    .flatMap((p) => p.missing)
    .filter((p, index, list) => list.findIndex((q) => q.id === p.id) === index)
  const deadline = nextDeadline(edition.data)

  return (
    <section className="space-y-6">
      <div className="space-y-3">
        {greeting}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-stone-300">{edition.data.name}</span>
          <Badge tone="gold">Fase: {phaseLabels[edition.data.phase]}</Badge>
        </div>
        {deadline && <Countdown to={deadline.to} label={deadline.label} />}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <ActionCard to="/nominar" emoji="📝" title="Nominar" highlight={nominationsOpen.length > 0}>
          {nominationsOpen.length > 0
            ? `${plural(nominationsOpen.length, 'categoría abierta', 'categorías abiertas')} · llevas ${plural(myNominations, 'nominación', 'nominaciones')}`
            : 'Nominaciones cerradas'}
        </ActionCard>
        <ActionCard to="/votar" emoji="🗳️" title="Votar" highlight={votedOpen < votingOpen.length}>
          {votingOpen.length > 0
            ? votedOpen === votingOpen.length
              ? '✓ Has votado en todas las categorías'
              : `Has votado ${votedOpen} de ${votingOpen.length}`
            : 'Votación cerrada'}
        </ActionCard>
        <ActionCard to="/estadisticas" emoji="📊" title="Estadísticas">
          {votingOpen.length > 0 && pendingVoters.length > 0
            ? `Faltan por votar: ${pendingVoters
                .slice(0, 4)
                .map((p) => p.display_name)
                .join(', ')}${pendingVoters.length > 4 ? '…' : ''}`
            : 'Participación, resultados y premios curiosos'}
        </ActionCard>
        <ActionCard to="/gala" emoji="🎬" title="Gala" highlight={revealed.length > 0}>
          {revealed.length > 0
            ? plural(revealed.length, 'premio revelado', 'premios revelados')
            : 'Los sobres siguen cerrados'}
        </ActionCard>
      </div>
    </section>
  )
}
