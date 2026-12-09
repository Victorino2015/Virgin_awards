import { PageHeader } from '@/shared/components'
import { hasSupabaseEnv } from '@/lib/env'

export function HomePage() {
  const configured = hasSupabaseEnv()

  return (
    <section>
      <PageHeader
        title="VirginAwards"
        subtitle="Los premios anuales del grupo: nomina, vota y descubre los ganadores en la gala."
      />
      {!configured && (
        <p
          role="status"
          className="rounded-lg border border-amber-700/60 bg-amber-950/40 p-4 text-sm text-amber-200"
        >
          Supabase todavía no está configurado. Copia <code>.env.example</code> como{' '}
          <code>.env.local</code> y rellena la URL y la clave anon.
        </p>
      )}
    </section>
  )
}
