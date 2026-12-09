import { Link } from 'react-router'
import type { EditionPhase } from '@/lib/database.types'
import { useAuth, useMe } from '@/features/participants'
import { Badge, Card, DecoDivider, EmptyState, ErrorAlert, PageLoader } from '@/shared/components'
import { useEditions } from '@/shared/data/queries'
import { phaseLabels } from '@/shared/lib/labels'

const phaseHint: Record<EditionPhase, string> = {
  setup: 'En preparación',
  nominations: 'Entra a proponer tus nominados',
  voting: 'Entra a votar',
  gala: 'La gala está en marcha',
  closed: 'Mira los ganadores y las estadísticas',
}

export function HomePage() {
  const me = useMe()
  const { isAdmin } = useAuth()
  const editions = useEditions()

  if (editions.isPending) return <PageLoader />
  if (editions.error) return <ErrorAlert error={editions.error} />

  return (
    <section className="space-y-6">
      <div className="py-2 text-center">
        <DecoDivider>Bienvenido</DecoDivider>
        <h1 className="font-display text-gold-400 mt-3 text-3xl sm:text-4xl">
          Hola, {me.display_name}
        </h1>
        <p className="mt-2 text-stone-400">Elige una gala para participar.</p>
      </div>

      {editions.data.length === 0 ? (
        <EmptyState title="Todavía no hay ninguna gala">
          {isAdmin ? (
            <Link to="/admin" className="text-gold-400 underline">
              Crea la primera
            </Link>
          ) : (
            'El admin la creará pronto.'
          )}
        </EmptyState>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {editions.data.map((edition) => {
            const hint = phaseHint[edition.phase]
            const active = edition.phase === 'nominations' || edition.phase === 'voting'
            return (
              <li key={edition.id}>
                <Link to={`/galas/${edition.id}`} className="group block h-full">
                  <Card
                    className={`group-hover:border-gold-500 h-full transition-colors ${
                      active
                        ? 'border-gold-600 outline-gold-800 outline outline-1 outline-offset-2'
                        : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <p className="font-display text-gold-300 text-xl">{edition.name}</p>
                      <Badge tone="gold">{phaseLabels[edition.phase]}</Badge>
                    </div>
                    <p className="mt-4 text-sm text-stone-300">{hint} →</p>
                  </Card>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
