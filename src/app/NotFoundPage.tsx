import { Link } from 'react-router'
import { PageHeader } from '@/shared/components'

export function NotFoundPage() {
  return (
    <section>
      <PageHeader title="Página no encontrada" />
      <Link to="/" className="text-gold-400 underline">
        Volver al inicio
      </Link>
    </section>
  )
}
