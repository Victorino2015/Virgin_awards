import { useSearchParams } from 'react-router'
import { PageHeader } from '@/shared/components'
import { GalasPanel } from './GalasPanel'
import { ParticipantsPanel } from './ParticipantsPanel'

const tabs = [
  { id: 'galas', label: 'Galas', Panel: GalasPanel },
  { id: 'participantes', label: 'Participantes', Panel: ParticipantsPanel },
] as const

export function AdminPage() {
  const [params, setParams] = useSearchParams()
  const current = tabs.find((tab) => tab.id === params.get('tab')) ?? tabs[0]
  const { Panel } = current

  return (
    <section className="space-y-6">
      <PageHeader
        title="Administración"
        subtitle="Crea galas y gestiona cada una por separado. Los participantes son los mismos para todas."
      />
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
