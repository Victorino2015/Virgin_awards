import { useQueryClient } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import type {
  CategoryRow,
  EditionRow,
  NomineeRow,
  ParticipantRow,
  VoteRow,
} from '@/lib/database.types'
import { setCategoryStatus } from '@/features/categories/api'
import { computeCuriousAwards } from '@/features/stats/lib/awards'
import { computeCategoryResult, type CategoryResult } from '@/features/stats/lib/results'
import { NomineeCard, votableNominees } from '@/features/voting'
import { Avatar, Button, Checkbox, ErrorAlert, MediaView, PageLoader } from '@/shared/components'
import {
  fetchVotes,
  keys,
  useCurrentEdition,
  useCategories,
  useNominations,
  useNominees,
  useParticipants,
} from '@/shared/data/queries'
import { formatPercent, plural } from '@/shared/lib/format'
import { celebrate } from './confetti'
import { Envelope } from './Envelope'
import { computePodium } from './lib/podium'
import { jumpTargets, nextStep, opensEnvelope, previousStep, stepKey, type Step } from './lib/steps'
import { RouletteModal } from './Roulette'

interface GalaSetup {
  order: string[]
  excluded: string[]
}

function enterFullscreen() {
  const root = document.documentElement as { requestFullscreen?: () => Promise<void> }
  void root.requestFullscreen?.().catch(() => undefined)
}

const storageKey = (editionId: string) => `virginawards:gala:${editionId}`

function loadSetup(editionId: string): GalaSetup {
  try {
    const raw = localStorage.getItem(storageKey(editionId))
    if (raw) return JSON.parse(raw) as GalaSetup
  } catch {
    // Configuración guardada corrupta: se empieza de cero
  }
  return { order: [], excluded: [] }
}

/** Categorías candidatas en el orden elegido por el admin (las nuevas, al final). */
function orderCategories(categories: CategoryRow[], setup: GalaSetup): CategoryRow[] {
  const candidates = categories.filter((c) => c.status === 'closed' || c.status === 'revealed')
  const position = (id: string) => {
    const index = setup.order.indexOf(id)
    return index === -1 ? Number.MAX_SAFE_INTEGER : index
  }
  return [...candidates].sort((a, b) => position(a.id) - position(b.id) || a.position - b.position)
}

function SetupScreen({
  edition,
  categories,
  onStart,
}: {
  edition: EditionRow
  categories: CategoryRow[]
  onStart: (selected: CategoryRow[]) => void
}) {
  const [setup, setSetup] = useState<GalaSetup>(() => loadSetup(edition.id))
  const ordered = orderCategories(categories, setup)
  const selected = ordered.filter((c) => !setup.excluded.includes(c.id))
  const pendingVoting = categories.filter(
    (c) => c.status === 'voting_open' || c.status === 'nominations_open',
  )

  const save = (next: GalaSetup) => {
    setSetup(next)
    localStorage.setItem(storageKey(edition.id), JSON.stringify(next))
  }
  const move = (index: number, delta: number) => {
    const ids = ordered.map((c) => c.id)
    const [item] = ids.splice(index, 1)
    if (item) ids.splice(index + delta, 0, item)
    save({ ...setup, order: ids })
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6 px-4 py-10">
      <div className="text-center">
        <p className="text-5xl">🎬</p>
        <h1 className="font-display text-gold-400 mt-2 text-4xl">{edition.name}</h1>
        <p className="mt-2 text-stone-400">Prepara el orden de los sobres antes de empezar.</p>
      </div>
      {pendingVoting.length > 0 && (
        <p className="rounded-lg border border-amber-700/60 bg-amber-950/40 p-3 text-sm text-amber-200">
          {plural(pendingVoting.length, 'categoría sigue', 'categorías siguen')} abiertas y no
          entran en la gala: {pendingVoting.map((c) => c.name).join(', ')}. Ciérralas en
          Administración → Edición y fases → Gala.
        </p>
      )}
      {ordered.length === 0 ? (
        <p className="text-center text-stone-400">
          No hay categorías cerradas todavía. Pasa la edición a la fase «Gala» para cerrarlas.
        </p>
      ) : (
        <ol className="space-y-2">
          {ordered.map((category, index) => {
            const included = !setup.excluded.includes(category.id)
            return (
              <li
                key={category.id}
                className="border-night-700 bg-night-800 flex items-center gap-3 rounded-lg border px-3 py-2"
              >
                <span className="w-6 text-right text-stone-500">{index + 1}</span>
                <Checkbox
                  label={
                    <span className={included ? '' : 'text-stone-500 line-through'}>
                      {category.name}
                    </span>
                  }
                  checked={included}
                  onChange={(event) => {
                    save({
                      ...setup,
                      excluded: event.target.checked
                        ? setup.excluded.filter((id) => id !== category.id)
                        : [...setup.excluded, category.id],
                    })
                  }}
                  className="flex-1"
                />
                {category.status === 'revealed' && (
                  <span className="text-gold-500 text-xs">ya revelada</span>
                )}
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label={`Subir ${category.name}`}
                  disabled={index === 0}
                  onClick={() => {
                    move(index, -1)
                  }}
                >
                  ▲
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label={`Bajar ${category.name}`}
                  disabled={index === ordered.length - 1}
                  onClick={() => {
                    move(index, 1)
                  }}
                >
                  ▼
                </Button>
              </li>
            )
          })}
        </ol>
      )}
      <div className="flex flex-wrap justify-center gap-3">
        <Link
          to={`/admin/galas/${edition.id}`}
          className="hover:bg-night-700 rounded-lg px-4 py-2 text-stone-300"
        >
          Volver
        </Link>
        <Button
          size="lg"
          disabled={selected.length === 0}
          onClick={() => {
            enterFullscreen()
            onStart(selected)
          }}
        >
          Empezar la gala ({selected.length})
        </Button>
      </div>
      <p className="text-center text-xs text-stone-500">
        Modo sin spoilers: nadie ve resultados hasta que abres cada sobre. Al abrirlo, esa categoría
        queda revelada para todos. Avanza con → o espacio, retrocede con ← y salta a cualquier
        premio con el menú de arriba.
      </p>
    </div>
  )
}

const jumpLabels: Record<Exclude<Step['kind'], 'category'>, string> = {
  intro: 'Inicio',
  podium: 'Podio final',
  awards: 'Premios curiosos',
  end: 'Despedida',
}

function CountdownStage({ onDone }: { onDone: () => void }) {
  const [count, setCount] = useState(3)
  useEffect(() => {
    if (count === 0) {
      onDone()
      return
    }
    const timer = window.setTimeout(() => {
      setCount(count - 1)
    }, 900)
    return () => {
      window.clearTimeout(timer)
    }
  }, [count, onDone])

  return (
    <div className="flex h-full items-center justify-center">
      <AnimatePresence mode="popLayout">
        {count > 0 && (
          <motion.span
            key={count}
            initial={{ scale: 2.5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.4, opacity: 0 }}
            transition={{ duration: 0.45 }}
            className="font-display text-gold-400 text-[12rem] leading-none drop-shadow-[0_0_40px_rgba(233,196,90,0.5)]"
          >
            {count}
          </motion.span>
        )}
      </AnimatePresence>
    </div>
  )
}

function WinnerName({ nominee }: { nominee: NomineeRow }) {
  return (
    <div className="flex flex-col items-center gap-2">
      {nominee.kind === 'participant' && <Avatar name={nominee.name} size="lg" />}
      <p className="font-display text-3xl leading-tight sm:text-4xl">{nominee.name}</p>
    </div>
  )
}

/** Quién votó a quién y cuánta gente votó, para enseñarlo justo después del sobre. */
function CategoryStats({
  result,
  votes,
  participants,
}: {
  result: CategoryResult
  votes: VoteRow[]
  participants: ParticipantRow[]
}) {
  const names = new Map(participants.map((p) => [p.id, p.display_name]))
  const own = votes.filter((v) => v.category_id === result.category.id)
  const voters = new Set(own.map((v) => v.participant_id))
  const missing = participants.filter((p) => !voters.has(p.id))
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="border-night-600 bg-night-800/80 space-y-5 rounded-2xl border p-6"
    >
      <p className="text-center text-lg text-stone-300">
        Votaron <strong className="text-gold-300">{voters.size}</strong> de {participants.length} (
        {formatPercent(participants.length ? voters.size / participants.length : 0)})
      </p>
      <ul className="grid gap-3 sm:grid-cols-2">
        {result.entries
          .filter((entry) => entry.votes > 0)
          .map((entry) => (
            <li key={entry.nominee.id} className="bg-night-900/60 rounded-xl p-4">
              <p className="text-gold-300 font-semibold">
                {entry.nominee.name}{' '}
                <span className="text-sm font-normal text-stone-400">
                  · {plural(entry.votes, 'voto')}
                </span>
              </p>
              <p className="mt-1 text-stone-300">
                {own
                  .filter((v) => v.nominee_id === entry.nominee.id)
                  .map((v) => names.get(v.participant_id) ?? '¿?')
                  .join(', ')}
              </p>
            </li>
          ))}
      </ul>
      {missing.length > 0 && (
        <p className="text-center text-sm text-stone-400">
          No votaron: {missing.map((p) => p.display_name).join(', ')}
        </p>
      )}
    </motion.div>
  )
}

function ResultsStage({
  result,
  votes,
  participants,
}: {
  result: CategoryResult
  votes: VoteRow[]
  participants: ParticipantRow[]
}) {
  const [details, setDetails] = useState(false)
  return (
    <div className="mx-auto w-full max-w-4xl space-y-8">
      <div className="text-center">
        <p className="text-gold-500 text-sm tracking-[0.3em] uppercase">
          {result.tie ? 'Empate' : 'Ganador'}
        </p>
        <div className="mt-4 flex flex-wrap justify-center gap-10">
          {result.winners.length === 0 ? (
            <p className="text-2xl text-stone-400">Nadie votó en esta categoría</p>
          ) : (
            result.winners.map((winner) => (
              <motion.div
                key={winner.id}
                initial={{ scale: 0.6, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="flex max-w-md flex-col items-center gap-3"
              >
                {winner.kind === 'participant' ? (
                  <Avatar name={winner.name} size="xl" />
                ) : (
                  <MediaView kind={winner.kind} url={winner.media_url} title={winner.name} />
                )}
                <p className="font-display text-gold-300 text-4xl sm:text-5xl">🏆 {winner.name}</p>
              </motion.div>
            ))
          )}
        </div>
      </div>
      {result.total > 0 && (
        <ul className="space-y-3">
          {result.entries.map((entry, index) => {
            const win = result.winners.some((w) => w.id === entry.nominee.id)
            return (
              <li
                key={entry.nominee.id}
                className="grid grid-cols-[minmax(0,14rem)_1fr_6rem] items-center gap-4"
              >
                <span
                  className={`truncate text-right text-lg ${win ? 'text-gold-300 font-semibold' : 'text-stone-300'}`}
                >
                  {entry.nominee.name}
                </span>
                <div className="bg-night-800 h-8 overflow-hidden rounded-full">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${entry.share * 100}%` }}
                    transition={{ delay: 0.3 + index * 0.15, duration: 0.8, ease: 'easeOut' }}
                    className={`h-full rounded-full ${win ? 'bg-gold-500' : 'bg-stone-600'}`}
                  />
                </div>
                <span className="text-stone-300 tabular-nums">
                  {entry.votes} · {formatPercent(entry.share)}
                </span>
              </li>
            )
          })}
        </ul>
      )}
      {result.total > 0 && (
        <div className="space-y-4 text-center">
          <Button
            variant="secondary"
            onClick={() => {
              setDetails(!details)
            }}
          >
            {details ? 'Ocultar estadísticas' : '📊 Ver quién votó a quién'}
          </Button>
          {details && <CategoryStats result={result} votes={votes} participants={participants} />}
        </div>
      )}
    </div>
  )
}

function PodiumStage({
  results,
  participants,
}: {
  results: CategoryResult[]
  participants: ParticipantRow[]
}) {
  const podium = computePodium(results, participants)
  const layout = [2, 1, 3] as const
  const heights = { 1: 'h-56', 2: 'h-40', 3: 'h-28' }

  useEffect(() => {
    if (podium.length) {
      const timer = window.setTimeout(celebrate, 1600)
      return () => {
        window.clearTimeout(timer)
      }
    }
  }, [podium.length])

  if (podium.length === 0) {
    return (
      <p className="text-center text-2xl text-stone-400">
        Este año ningún miembro del grupo se ha llevado premio.
      </p>
    )
  }

  return (
    <div className="mx-auto w-full max-w-4xl">
      <h2 className="font-display text-gold-400 mb-10 text-center text-5xl">Podio final</h2>
      <div className="flex items-end justify-center gap-4">
        {layout.map((place, order) => {
          const step = podium.find((s) => s.place === place)
          if (!step) return <div key={place} className="w-1/3" />
          return (
            <motion.div
              key={place}
              initial={{ y: 120, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.4 + (2 - order) * 0.35, type: 'spring', bounce: 0.3 }}
              className="flex w-1/3 flex-col items-center gap-3"
            >
              <div className="flex flex-wrap justify-center gap-2">
                {step.people.map((person) => (
                  <div key={person.id} className="flex flex-col items-center gap-1">
                    <Avatar name={person.display_name} size={place === 1 ? 'xl' : 'lg'} />
                    <span className="text-center text-xl font-semibold">{person.display_name}</span>
                  </div>
                ))}
              </div>
              <div
                className={`flex w-full flex-col items-center justify-start rounded-t-xl pt-4 ${heights[place]} ${
                  place === 1
                    ? 'bg-gold-500 text-night-900'
                    : place === 2
                      ? 'text-night-900 bg-stone-400'
                      : 'bg-amber-800 text-amber-100'
                }`}
              >
                <span className="font-display text-5xl">{place}º</span>
                <span className="text-sm font-semibold">{plural(step.wins, 'premio')}</span>
              </div>
            </motion.div>
          )
        })}
      </div>
    </div>
  )
}

export function GalaPresenter() {
  const queryClient = useQueryClient()
  const edition = useCurrentEdition()
  const editionId = edition.data?.id
  const categories = useCategories(editionId)
  const nominees = useNominees(editionId)
  const nominations = useNominations(editionId)
  const participants = useParticipants()

  const [show, setShow] = useState<CategoryRow[] | null>(null)
  const [step, setStep] = useState<Step>({ kind: 'intro' })
  const [results, setResults] = useState<Record<string, CategoryResult>>({})
  const [allVotes, setAllVotes] = useState<VoteRow[]>([])
  const [revealError, setRevealError] = useState<unknown>(null)
  const [roulette, setRoulette] = useState(false)

  const current = step.kind === 'category' ? show?.[step.index] : undefined

  const reveal = useCallback(
    async (category: CategoryRow) => {
      if (!editionId) return
      try {
        setRevealError(null)
        const votes = await queryClient.query({
          queryKey: keys.votes(editionId),
          queryFn: () => fetchVotes(editionId),
          staleTime: 0,
        })
        setAllVotes(votes)
        setResults((prev) => ({
          ...prev,
          [category.id]: computeCategoryResult(category, nominees.data ?? [], votes),
        }))
        if (category.status !== 'revealed') {
          await setCategoryStatus(category.id, 'revealed')
          void queryClient.invalidateQueries({ queryKey: keys.categories(editionId) })
        }
      } catch (error) {
        setRevealError(error)
      }
    },
    [editionId, queryClient, nominees.data],
  )

  const next = useCallback(() => {
    if (!show) return
    if (opensEnvelope(step)) {
      const category = show[step.index]
      if (category) void reveal(category)
    }
    // Saltar la cuenta atrás abre el sobre igual que si terminara sola
    if (step.kind === 'category' && step.stage === 'countdown') window.setTimeout(celebrate, 1300)
    setStep(nextStep(step, show.length))
  }, [show, step, reveal])

  const jump = useCallback((target: Step) => {
    setStep(target)
  }, [])

  const previous = useCallback(() => {
    const target = previousStep(step, show?.length ?? 0)
    // Volver al sobre o a los resultados de un premio no abierto en esta sesión
    // (tras saltar con el menú): se cargan sus votos para no dejar la pantalla vacía
    if (target.kind === 'category' && (target.stage === 'envelope' || target.stage === 'results')) {
      const category = show?.[target.index]
      if (category && !results[category.id]) void reveal(category)
    }
    setStep(target)
  }, [show, step, results, reveal])

  useEffect(() => {
    if (!show) return
    const onKey = (event: KeyboardEvent) => {
      if (roulette) return
      if (event.key === 'ArrowRight' || event.key === ' ' || event.key === 'PageDown') {
        event.preventDefault()
        next()
      } else if (event.key === 'ArrowLeft' || event.key === 'PageUp') {
        event.preventDefault()
        previous()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
    }
  }, [show, next, previous, roulette])

  const onCountdownDone = useCallback(() => {
    setStep((s) =>
      s.kind === 'category' && s.stage === 'countdown' ? { ...s, stage: 'envelope' } : s,
    )
    window.setTimeout(celebrate, 1300)
  }, [])

  // Para el podio y los premios curiosos: todas las categorías ya reveladas
  const finalResults = useMemo(() => {
    const revealed = (categories.data ?? []).filter((c) => c.status === 'revealed' || results[c.id])
    return revealed.map(
      (c) => results[c.id] ?? computeCategoryResult(c, nominees.data ?? [], allVotes),
    )
  }, [categories.data, nominees.data, allVotes, results])

  // Al llegar al podio se recargan los votos por si había categorías reveladas antes
  useEffect(() => {
    if (step.kind !== 'podium' || !editionId) return
    void queryClient
      .query({
        queryKey: keys.votes(editionId),
        queryFn: () => fetchVotes(editionId),
        staleTime: 0,
      })
      .then(setAllVotes)
  }, [step.kind, editionId, queryClient])

  const loading =
    edition.isPending ||
    (Boolean(editionId) && (categories.isPending || nominees.isPending || participants.isPending))
  if (loading) return <PageLoader />
  const error = edition.error ?? categories.error ?? nominees.error ?? participants.error
  if (error) return <ErrorAlert error={error} className="m-6" />
  if (!edition.data)
    return <ErrorAlert error={{ message: 'No se encuentra esta gala.' }} className="m-6" />

  if (!show) {
    return (
      <SetupScreen
        edition={edition.data}
        categories={categories.data ?? []}
        onStart={(selected) => {
          setShow(selected)
          setStep({ kind: 'intro' })
        }}
      />
    )
  }

  const total = show.length
  const result = current ? results[current.id] : undefined
  const winnerReady = Boolean(result)
  const awards =
    step.kind === 'awards'
      ? computeCuriousAwards({
          results: finalResults,
          votes: allVotes,
          nominations: nominations.data ?? [],
          participants: participants.data ?? [],
        })
      : []

  const nextLabel =
    step.kind === 'category'
      ? step.stage === 'nominees'
        ? '✉️ Abrir el sobre'
        : step.stage === 'envelope'
          ? 'Ver votos'
          : 'Siguiente premio'
      : step.kind === 'intro'
        ? 'Empezar'
        : 'Siguiente'

  return (
    <div className="bg-night-900 fixed inset-0 z-30 flex flex-col overflow-hidden bg-[radial-gradient(ellipse_at_top,rgba(212,169,55,0.18),transparent_60%)]">
      <header className="flex items-center justify-between gap-3 px-4 py-2 text-sm text-stone-500">
        <span className="font-display text-gold-500">{edition.data.name}</span>
        <label className="flex items-center gap-2">
          <span className="sr-only">Ir a</span>
          <select
            aria-label="Ir a"
            className="border-night-600 bg-night-800 max-w-[45vw] rounded-md border px-2 py-1 text-stone-300"
            value={stepKey(step)}
            onChange={(event) => {
              const target = jumpTargets(total).find((t) => stepKey(t) === event.target.value)
              if (target) jump(target)
            }}
          >
            {jumpTargets(total).map((target) => (
              <option key={stepKey(target)} value={stepKey(target)}>
                {target.kind === 'category'
                  ? `${target.index + 1} / ${total} · ${show[target.index]?.name ?? ''}`
                  : jumpLabels[target.kind]}
              </option>
            ))}
          </select>
        </label>
        <div className="flex items-center gap-1">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setRoulette(true)
            }}
            aria-label="Ruleta"
          >
            🎡
          </Button>
          <Button
            size="sm"
            variant="ghost"
            aria-label="Pantalla completa"
            onClick={() => {
              if (document.fullscreenElement) void document.exitFullscreen()
              else enterFullscreen()
            }}
          >
            ⛶
          </Button>
          <Link
            to={`/admin/galas/${edition.data.id}`}
            className="hover:bg-night-700 rounded-md px-2 py-1"
          >
            Salir
          </Link>
        </div>
      </header>

      <main className="flex flex-1 flex-col items-center justify-center overflow-y-auto px-6 py-4">
        <AnimatePresence mode="wait">
          <motion.div
            key={
              step.kind === 'category'
                ? `c${step.index}-${step.stage === 'nominees' ? 'n' : 'r'}`
                : step.kind
            }
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -30 }}
            transition={{ duration: 0.4 }}
            className="flex w-full flex-1 flex-col items-center justify-center"
          >
            {step.kind === 'intro' && (
              <div className="space-y-6 text-center">
                <p className="text-7xl">🏆</p>
                <h1 className="font-display text-gold-400 text-6xl sm:text-8xl">
                  {edition.data.name}
                </h1>
                <p className="text-2xl text-stone-300">{plural(total, 'premio')} esta noche</p>
              </div>
            )}

            {step.kind === 'category' && current && step.stage === 'nominees' && (
              <div className="w-full max-w-6xl space-y-8">
                <div className="text-center">
                  <p className="text-gold-500 text-sm tracking-[0.3em] uppercase">
                    Los nominados a
                  </p>
                  <h2 className="font-display text-gold-300 mt-2 text-5xl sm:text-7xl">
                    {current.name}
                  </h2>
                  {current.description && (
                    <p className="mt-3 text-xl text-stone-400">{current.description}</p>
                  )}
                </div>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {votableNominees(nominees.data ?? [], current.id).map((nominee, index) => (
                    <motion.div
                      key={nominee.id}
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ delay: 0.2 + index * 0.25 }}
                    >
                      <NomineeCard nominee={nominee} size="lg" />
                    </motion.div>
                  ))}
                </div>
              </div>
            )}

            {step.kind === 'category' && current && step.stage === 'countdown' && (
              <CountdownStage onDone={onCountdownDone} />
            )}

            {step.kind === 'category' && current && step.stage === 'envelope' && (
              <div className="w-full space-y-6 pt-24">
                <Envelope open={winnerReady} categoryName={current.name}>
                  {result && result.winners.length > 0 ? (
                    <div className="flex flex-wrap justify-center gap-6">
                      {result.winners.map((winner) => (
                        <WinnerName key={winner.id} nominee={winner} />
                      ))}
                    </div>
                  ) : (
                    <p className="font-display text-2xl">{result ? 'Sin votos' : '…'}</p>
                  )}
                </Envelope>
                {result?.tie && <p className="text-center text-2xl text-amber-300">¡Empate!</p>}
              </div>
            )}

            {step.kind === 'category' && current && step.stage === 'results' && result && (
              <ResultsStage
                result={result}
                votes={allVotes}
                participants={participants.data ?? []}
              />
            )}

            {step.kind === 'podium' && (
              <PodiumStage results={finalResults} participants={participants.data ?? []} />
            )}

            {step.kind === 'awards' && (
              <div className="w-full max-w-5xl space-y-8">
                <h2 className="font-display text-gold-400 text-center text-5xl">
                  Premios curiosos
                </h2>
                {awards.length === 0 ? (
                  <p className="text-center text-xl text-stone-400">No hay datos suficientes.</p>
                ) : (
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {awards.map((award, index) => (
                      <motion.div
                        key={award.id}
                        initial={{ opacity: 0, rotateY: 90 }}
                        animate={{ opacity: 1, rotateY: 0 }}
                        transition={{ delay: index * 0.4 }}
                        className="border-night-600 bg-night-800 rounded-xl border p-5 text-center"
                      >
                        <p className="text-5xl">{award.emoji}</p>
                        <p className="font-display text-gold-300 mt-2 text-2xl">{award.title}</p>
                        <p className="mt-3 text-2xl font-semibold">{award.winners.join(', ')}</p>
                        <p className="text-stone-400">{award.detail}</p>
                      </motion.div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {step.kind === 'end' && (
              <div className="space-y-6 text-center">
                <p className="text-7xl">🥂</p>
                <h2 className="font-display text-gold-400 text-6xl">¡Gracias por venir!</h2>
                <p className="text-xl text-stone-400">¡Hasta la próxima!</p>
                <Link
                  to={`/galas/${edition.data.id}?ver=estadisticas`}
                  className="text-gold-400 inline-block underline"
                >
                  Ver todas las estadísticas
                </Link>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
        <ErrorAlert error={revealError} className="mt-4" />
      </main>

      <footer className="flex items-center justify-center gap-4 px-4 py-4">
        <Button variant="secondary" onClick={previous} disabled={step.kind === 'intro'}>
          ← Anterior
        </Button>
        {step.kind === 'category' && step.stage === 'countdown' && (
          <Button size="lg" variant="secondary" onClick={next}>
            Saltar ⏭
          </Button>
        )}
        {step.kind !== 'end' && !(step.kind === 'category' && step.stage === 'countdown') && (
          <Button
            size="lg"
            onClick={next}
            disabled={step.kind === 'category' && step.stage === 'envelope' && !winnerReady}
          >
            {nextLabel}
          </Button>
        )}
      </footer>

      <RouletteModal
        open={roulette}
        onClose={() => {
          setRoulette(false)
        }}
      />
    </div>
  )
}
