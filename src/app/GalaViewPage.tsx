import { lazy, Suspense } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useAuth } from '@/features/participants'
import { NominationsPage } from '@/features/nominations'
import { VotingPage } from '@/features/voting'
import { DecoDivider, EmptyState, ErrorAlert, PageLoader, PhaseSteps } from '@/shared/components'
import { useCurrentEdition } from '@/shared/data/queries'
import { phaseLabels } from '@/shared/lib/labels'

// Gráficos y animaciones solo se descargan al abrir esas fases
const GalaPage = lazy(() =>
  import('@/features/gala/GalaPage').then((m) => ({ default: m.GalaPage })),
)
const StatsPage = lazy(() => import('@/features/stats').then((m) => ({ default: m.StatsPage })))

function ClosedTabs() {
  const [params, setParams] = useSearchParams()
  const stats = params.get('ver') === 'estadisticas'
  const tabs = [
    { id: 'ganadores', label: 'Ganadores', active: !stats },
    { id: 'estadisticas', label: 'Estadísticas', active: stats },
  ]
  return (
    <>
      <div role="tablist" className="border-night-700 flex gap-1 border-b">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            role="tab"
            type="button"
            aria-selected={tab.active}
            onClick={() => {
              setParams(tab.id === 'estadisticas' ? { ver: 'estadisticas' } : {})
            }}
            className={`-mb-px border-b-2 px-4 py-2 transition-colors ${
              tab.active
                ? 'border-gold-500 text-gold-300'
                : 'border-transparent text-stone-400 hover:text-stone-200'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>
      <Suspense fallback={<PageLoader />}>{stats ? <StatsPage /> : <GalaPage />}</Suspense>
    </>
  )
}

export function GalaViewPage() {
  const { isAdmin } = useAuth()
  const edition = useCurrentEdition()

  if (edition.isPending) return <PageLoader />
  if (edition.error) return <ErrorAlert error={edition.error} />
  if (!edition.data) {
    return (
      <EmptyState title="No se encuentra esta gala">
        <Link to="/" className="text-gold-400 underline">
          Volver a las galas
        </Link>
      </EmptyState>
    )
  }
  const gala = edition.data

  return (
    <section className="space-y-6">
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-3 text-xs tracking-[0.2em] uppercase">
          <Link to="/" className="hover:text-gold-300 text-stone-400">
            ← Todas las galas
          </Link>
          {isAdmin && (
            <Link to={`/admin/galas/${gala.id}`} className="text-gold-500 hover:text-gold-300">
              Gestionar
            </Link>
          )}
        </div>
        <div className="text-center">
          <DecoDivider>{phaseLabels[gala.phase]}</DecoDivider>
          <h1 className="font-display text-gold-300 mt-3 text-3xl sm:text-5xl">{gala.name}</h1>
        </div>
        <PhaseSteps phase={gala.phase} />
      </div>

      {gala.phase === 'setup' && (
        <EmptyState title="Gala en preparación">El admin está preparando los premios.</EmptyState>
      )}
      {gala.phase === 'nominations' && <NominationsPage />}
      {gala.phase === 'voting' && <VotingPage />}
      {gala.phase === 'gala' && (
        <Suspense fallback={<PageLoader />}>
          <GalaPage />
        </Suspense>
      )}
      {gala.phase === 'closed' && <ClosedTabs />}
    </section>
  )
}
