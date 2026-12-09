import type { RouteObject } from 'react-router'
import { NominationsPage } from '@/features/nominations'
import {
  LoginPage,
  ProfilePage,
  RegisterPage,
  RequireAdmin,
  RequireAuth,
} from '@/features/participants'
import { VotingPage } from '@/features/voting'
import { AppLayout } from './AppLayout'
import { HomePage } from './HomePage'
import { NotFoundPage } from './NotFoundPage'

// Pantallas pesadas (gráficos, animaciones, administración) se cargan al abrirlas
const lazyStats = async () => ({ Component: (await import('@/features/stats')).StatsPage })
const lazyGala = async () => ({ Component: (await import('@/features/gala/GalaPage')).GalaPage })
const lazyAdmin = async () => {
  const { AdminPage } = await import('@/features/admin')
  return {
    Component: () => (
      <RequireAdmin>
        <AdminPage />
      </RequireAdmin>
    ),
  }
}
const lazyPresenter = async () => {
  const { GalaPresenter } = await import('@/features/gala/GalaPresenter')
  return {
    Component: () => (
      <RequireAuth>
        <RequireAdmin>
          <GalaPresenter />
        </RequireAdmin>
      </RequireAuth>
    ),
  }
}

export const routes: RouteObject[] = [
  { path: '/login', element: <LoginPage /> },
  { path: '/registro', element: <RegisterPage /> },
  { path: '/gala/presentar', lazy: lazyPresenter },
  {
    path: '/',
    element: <AppLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'nominar', element: <NominationsPage /> },
      { path: 'votar', element: <VotingPage /> },
      { path: 'estadisticas', lazy: lazyStats },
      { path: 'gala', lazy: lazyGala },
      { path: 'perfil', element: <ProfilePage /> },
      { path: 'admin', lazy: lazyAdmin },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]
