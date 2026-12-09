import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router'
import { Alert, Button, ErrorAlert, PageLoader } from '@/shared/components'
import { useAuth } from './auth-context'

export function RequireAuth({ children }: { children: ReactNode }) {
  const { status, error, signOut } = useAuth()
  const location = useLocation()

  if (status === 'loading') return <PageLoader />
  if (status === 'signed-out' || status === 'unconfigured') {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }
  if (status === 'unlinked') {
    return (
      <div className="mx-auto max-w-md space-y-4 px-4 py-16">
        {error ? (
          <ErrorAlert error={error} />
        ) : (
          <Alert tone="warning">
            Tu cuenta no está vinculada a ningún participante. Pide al admin una invitación nueva.
          </Alert>
        )}
        <Button variant="secondary" onClick={() => void signOut()}>
          Salir
        </Button>
      </div>
    )
  }
  return children
}

export function RequireAdmin({ children }: { children: ReactNode }) {
  const { isAdmin } = useAuth()
  if (!isAdmin) {
    return <Alert tone="warning">Esta sección es solo para el admin de Virgin Awards.</Alert>
  }
  return children
}
