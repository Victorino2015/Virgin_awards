import { lazy, Suspense } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useAuth } from '@/features/participants'
import { NominationsPage } from '@/features/nominations'
import { VotingPage } from '@/features/voting'
import { EmptyState, ErrorAlert, PageLoader, PhaseSteps } from '@/shared/components'
import { useCurrentEdition } from '@/shared/data/queries'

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
      <div className="space-y-3">
        <Link to="/" className="text-sm text-stone-400 hover:text-stone-200">
          ← Todas las galas
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-display text-gold-400 text-3xl sm:text-4xl">{gala.name}</h1>
          {isAdmin && (
            <Link
              to={`/admin/galas/${gala.id}`}
              className="border-night-600 hover:bg-night-700 rounded-lg border px-4 py-2 text-sm text-stone-300"
            >
              ⚙️ Gestionar
            </Link>
          )}
        </div>
        <PhaseSteps phase={gala.phase} />
      </div>

      {gala.phase === 'setup' && (
        <EmptyState icon="🛠️" title="Gala en preparación">
          El admin está preparando los premios.
        </EmptyState>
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
