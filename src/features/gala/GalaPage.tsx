import { useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '@/features/participants'
import { computeCategoryResult } from '@/features/stats/lib/results'
import {
  Avatar,
  Button,
  Card,
  Checkbox,
  Countdown,
  EmptyState,
  ErrorAlert,
  PageHeader,
  PageLoader,
} from '@/shared/components'
import { useActiveEdition, useCategories, useNominees, useVotes } from '@/shared/data/queries'
import { smallBurst } from './confetti'

export function GalaPage() {
  const { isAdmin } = useAuth()
  const edition = useActiveEdition()
  const editionId = edition.data?.id
  const categories = useCategories(editionId)
  const nominees = useNominees(editionId)
  const votes = useVotes(editionId, 15_000)
  const [spoilerFree, setSpoilerFree] = useState(true)
  const [opened, setOpened] = useState<Set<string>>(new Set())

  const loading =
    edition.isPending ||
    (Boolean(editionId) && (categories.isPending || nominees.isPending || votes.isPending))
  if (loading) return <PageLoader />
  const error = edition.error ?? categories.error ?? nominees.error ?? votes.error
  if (error) return <ErrorAlert error={error} />
  if (!edition.data) return <EmptyState title="No hay ninguna edición activa" />

  const revealed = (categories.data ?? []).filter((c) => c.status === 'revealed')

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <PageHeader title="Gala" subtitle={edition.data.name} />
        {isAdmin && (
          <Link
            to="/gala/presentar"
            className="bg-gold-500 text-night-900 hover:bg-gold-400 mb-8 rounded-lg px-4 py-2 font-semibold"
          >
            🎬 Presentar la gala
          </Link>
        )}
      </div>

      {edition.data.gala_at && <Countdown to={edition.data.gala_at} label="La gala empieza en" />}

      {revealed.length === 0 ? (
        <EmptyState icon="✉️" title="Los sobres siguen cerrados">
          Los ganadores aparecerán aquí a medida que se revelen en la gala.
        </EmptyState>
      ) : (
        <>
          <Checkbox
            label="Modo sin spoilers: tapar los ganadores hasta que los toque"
            checked={spoilerFree}
            onChange={(event) => {
              setSpoilerFree(event.target.checked)
            }}
          />
          <ul className="grid gap-4 sm:grid-cols-2">
            {revealed.map((category) => {
              const result = computeCategoryResult(category, nominees.data ?? [], votes.data ?? [])
              const hidden = spoilerFree && !opened.has(category.id)
              return (
                <li key={category.id}>
                  <Card className="flex h-full flex-col gap-3 text-center">
                    <p className="font-display text-gold-300 text-xl">{category.name}</p>
                    {hidden ? (
                      <Button
                        variant="secondary"
                        className="mx-auto"
                        onClick={() => {
                          setOpened(new Set(opened).add(category.id))
                          smallBurst()
                        }}
                      >
                        ✉️ Abrir sobre
                      </Button>
                    ) : result.winners.length === 0 ? (
                      <p className="text-stone-400">Sin votos</p>
                    ) : (
                      <div className="flex flex-wrap justify-center gap-4">
                        {result.winners.map((winner) => (
                          <div key={winner.id} className="flex flex-col items-center gap-2">
                            {winner.kind === 'participant' && (
                              <Avatar name={winner.name} size="lg" />
                            )}
                            <p className="text-lg font-semibold">🏆 {winner.name}</p>
                          </div>
                        ))}
                      </div>
                    )}
                    {!hidden && (
                      <Link
                        to={`/estadisticas#${category.slug}`}
                        className="text-gold-400 mt-auto text-sm underline"
                      >
                        Ver votos
                      </Link>
                    )}
                  </Card>
                </li>
              )
            })}
          </ul>
        </>
      )}
    </section>
  )
}
