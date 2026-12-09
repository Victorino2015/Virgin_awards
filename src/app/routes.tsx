import type { RouteObject } from 'react-router'
import {
  LoginPage,
  ProfilePage,
  RegisterPage,
  RequireAdmin,
  RequireAuth,
} from '@/features/participants'
import { AppLayout } from './AppLayout'
import { GalaViewPage } from './GalaViewPage'
import { HomePage } from './HomePage'
import { NotFoundPage } from './NotFoundPage'

// La administración y la presentación se cargan al abrirlas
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
const lazyManager = async () => {
  const { GalaManagerPage } = await import('@/features/admin')
  return {
    Component: () => (
      <RequireAdmin>
        <GalaManagerPage />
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
  { path: '/admin/galas/:editionId/presentar', lazy: lazyPresenter },
  {
    path: '/',
    element: <AppLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'galas/:editionId', element: <GalaViewPage /> },
      { path: 'perfil', element: <ProfilePage /> },
      { path: 'admin', lazy: lazyAdmin },
      { path: 'admin/galas/:editionId', lazy: lazyManager },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]
