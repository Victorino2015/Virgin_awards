import { PageHeader } from './PageHeader'

interface ComingSoonProps {
  title: string
  description: string
  phase: number
}

/** Marcador temporal para pantallas que se construyen en fases posteriores. */
export function ComingSoon({ title, description, phase }: ComingSoonProps) {
  return (
    <section>
      <PageHeader title={title} subtitle={description} />
      <p className="border-night-700 bg-night-800 rounded-lg border p-4 text-sm text-stone-400">
        Disponible en la fase {phase} del plan de implementación.
      </p>
    </section>
  )
}
