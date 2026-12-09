import { Link, useSearchParams } from 'react-router'
import { CategoriesPanel } from '@/features/categories'
import { ModerationPanel } from '@/features/nominations'
import { PageHeader } from '@/shared/components'
import { EditionPanel } from './EditionPanel'
import { ParticipantsPanel } from './ParticipantsPanel'

const tabs = [
  { id: 'edicion', label: 'Edición y fases', Panel: EditionPanel },
  { id: 'participantes', label: 'Participantes', Panel: ParticipantsPanel },
  { id: 'categorias', label: 'Categorías', Panel: CategoriesPanel },
  { id: 'moderacion', label: 'Moderación', Panel: ModerationPanel },
] as const

export function AdminPage() {
  const [params, setParams] = useSearchParams()
  const current = tabs.find((tab) => tab.id === params.get('tab')) ?? tabs[0]
  const { Panel } = current

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <PageHeader title="Administración" subtitle="Fases, participantes, premios y nominados." />
        <Link
          to="/gala/presentar"
          className="bg-gold-500 text-night-900 hover:bg-gold-400 mb-8 rounded-lg px-4 py-2 font-semibold"
        >
          🎬 Presentar la gala
        </Link>
      </div>
      <div role="tablist" className="border-night-700 flex gap-1 overflow-x-auto border-b">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            role="tab"
            type="button"
            aria-selected={tab.id === current.id}
            onClick={() => {
              setParams({ tab: tab.id })
            }}
            className={`-mb-px border-b-2 px-4 py-2 whitespace-nowrap transition-colors ${
              tab.id === current.id
                ? 'border-gold-500 text-gold-300'
                : 'border-transparent text-stone-400 hover:text-stone-200'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>
      <div role="tabpanel">
        <Panel />
      </div>
    </section>
  )
}
