import type { RouteObject } from 'react-router'
import { AdminPage } from '@/features/admin'
import { GalaPage } from '@/features/gala'
import { StatsPage } from '@/features/stats'
import { VotingPage } from '@/features/voting'
import { Layout } from '@/shared/components'
import { HomePage } from './HomePage'
import { NotFoundPage } from './NotFoundPage'

export const routes: RouteObject[] = [
  {
    path: '/',
    element: <Layout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'votar', element: <VotingPage /> },
      { path: 'estadisticas', element: <StatsPage /> },
      { path: 'gala', element: <GalaPage /> },
      { path: 'admin', element: <AdminPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]
