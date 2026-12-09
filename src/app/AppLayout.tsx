import { NavLink } from 'react-router'
import { RouletteButton } from '@/features/gala/Roulette'
import { RequireAuth, useAuth } from '@/features/participants'
import { Avatar, Layout, type NavItem } from '@/shared/components'

function useLinks(): NavItem[] {
  const { isAdmin } = useAuth()
  return [
    { to: '/', label: 'Inicio', end: true },
    { to: '/nominar', label: 'Nominar' },
    { to: '/votar', label: 'Votar' },
    { to: '/estadisticas', label: 'Estadísticas' },
    { to: '/gala', label: 'Gala' },
    ...(isAdmin ? [{ to: '/admin', label: 'Admin' }] : []),
  ]
}

function Account() {
  const { participant } = useAuth()
  if (!participant) return null
  return (
    <NavLink
      to="/perfil"
      aria-label="Mi perfil"
      title={participant.display_name}
      className="shrink-0"
    >
      <Avatar name={participant.display_name} size="sm" />
    </NavLink>
  )
}

export function AppLayout() {
  return (
    <RequireAuth>
      <AppShell />
    </RequireAuth>
  )
}

function AppShell() {
  const links = useLinks()
  return <Layout links={links} account={<Account />} floating={<RouletteButton />} />
}
