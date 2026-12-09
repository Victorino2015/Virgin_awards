import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { EditionPhase, EditionRow, ParticipantRow } from '@/lib/database.types'
import { AuthContext, type AuthState } from '@/features/participants/auth-context'
import { createFakeSupabase } from '@/test/fake-supabase'
import { routes } from './routes'

let tables: Record<string, unknown[]> = {}
vi.mock('@/lib/supabase', () => ({ getSupabase: () => createFakeSupabase(tables) }))

const member: ParticipantRow = {
  id: 'p1',
  user_id: 'u1',
  username: 'ana',
  display_name: 'Ana',
  role: 'member',
  created_at: '',
}
const admin: ParticipantRow = { ...member, role: 'admin' }

function gala(phase: EditionPhase, name = 'VirginAwards 2026'): EditionRow {
  return { id: 'g1', name, phase, nominations_per_category: 3, created_at: '' }
}

function auth(participant: ParticipantRow | null): AuthState {
  return {
    status: participant ? 'signed-in' : 'signed-out',
    session: null,
    participant,
    isAdmin: participant?.role === 'admin',
    error: null,
    signOut: () => Promise.resolve(),
  }
}

function renderAt(path: string, participant: ParticipantRow | null) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <AuthContext value={auth(participant)}>
        <RouterProvider router={router} />
      </AuthContext>
    </QueryClientProvider>,
  )
  return router
}

// Las pantallas de administración y la gala se cargan bajo demanda
const slow = { timeout: 10_000 }

beforeEach(() => {
  tables = {}
})

describe('acceso', () => {
  it('sin sesión manda a la pantalla de entrar', async () => {
    const router = renderAt('/galas/g1', null)
    expect(await screen.findByRole('button', { name: 'Entrar' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/login')
  })

  it('el registro es público', async () => {
    renderAt('/registro?usuario=ana&codigo=ABCD2345', null)
    expect(await screen.findByLabelText('Usuario')).toHaveValue('ana')
    expect(screen.getByLabelText('Código de invitación')).toHaveValue('ABCD2345')
  })

  it('un miembro no puede entrar en administración', async () => {
    renderAt('/admin', member)
    expect(await screen.findByText(/solo para el admin/, undefined, slow)).toBeInTheDocument()
  })

  it('muestra 404 en rutas desconocidas', async () => {
    renderAt('/no-existe', member)
    expect(await screen.findByRole('heading', { name: 'Página no encontrada' })).toBeInTheDocument()
  })
})

describe('inicio', () => {
  it('lista todas las galas con su fase', async () => {
    tables.editions = [gala('nominations'), { ...gala('closed', 'Viaje a Lisboa'), id: 'g2' }]
    renderAt('/', member)
    expect(await screen.findByRole('link', { name: /VirginAwards 2026/ })).toHaveAttribute(
      'href',
      '/galas/g1',
    )
    expect(screen.getByRole('link', { name: /Viaje a Lisboa/ })).toHaveAttribute(
      'href',
      '/galas/g2',
    )
    expect(screen.getByText(/Entra a proponer tus nominados/)).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Admin' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Abrir la ruleta' })).toBeInTheDocument()
  })

  it('sin galas avisa al admin de que cree una', async () => {
    renderAt('/', admin)
    expect(await screen.findByRole('link', { name: 'Crea la primera' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Admin' })).toBeInTheDocument()
  })
})

describe('una gala solo enseña su fase actual', () => {
  it('en nominaciones', async () => {
    tables.editions = [gala('nominations')]
    renderAt('/galas/g1', member)
    expect(await screen.findByRole('heading', { name: 'Nominaciones' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Votación' })).not.toBeInTheDocument()
    expect(screen.queryByRole('tab', { name: 'Estadísticas' })).not.toBeInTheDocument()
    expect(screen.getByRole('listitem', { current: 'step' })).toHaveTextContent('Nominaciones')
  })

  it('las categorías de todos los miembros no salen al nominar', async () => {
    tables.editions = [gala('nominations')]
    tables.categories = [
      {
        id: 'c1',
        edition_id: 'g1',
        slug: 'miembro-del-ano',
        name: 'Miembro del año',
        description: '',
        position: 1,
        status: 'nominations_open',
        allowed_kinds: ['participant'],
        nominations_limit: null,
        all_members: true,
        created_at: '',
      },
    ]
    renderAt('/galas/g1', member)
    expect(await screen.findByText('Aquí no hay nada que nominar')).toBeInTheDocument()
    expect(screen.queryByText('Miembro del año')).not.toBeInTheDocument()
  })

  it('en votación', async () => {
    tables.editions = [gala('voting')]
    renderAt('/galas/g1', member)
    expect(await screen.findByRole('heading', { name: 'Votación' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Nominaciones' })).not.toBeInTheDocument()
  })

  it('las estadísticas solo aparecen con la gala cerrada', async () => {
    tables.editions = [gala('gala')]
    renderAt('/galas/g1', member)
    expect(await screen.findByRole('heading', { name: 'Ganadores' }, slow)).toBeInTheDocument()
    expect(screen.queryByRole('tab', { name: 'Estadísticas' })).not.toBeInTheDocument()
  })

  it('cerrada: ganadores y estadísticas', async () => {
    tables.editions = [gala('closed')]
    renderAt('/galas/g1?ver=estadisticas', member)
    expect(await screen.findByRole('tab', { name: 'Estadísticas' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    expect(await screen.findByRole('heading', { name: 'Estadísticas' }, slow)).toBeInTheDocument()
  })

  it('una gala que no existe', async () => {
    renderAt('/galas/nada', member)
    expect(await screen.findByText('No se encuentra esta gala')).toBeInTheDocument()
  })
})

describe('administración', () => {
  it('lista las galas para gestionarlas', async () => {
    tables.editions = [gala('voting')]
    renderAt('/admin', admin)
    expect(await screen.findByRole('heading', { name: 'Administración' }, slow)).toBeInTheDocument()
    expect(await screen.findByRole('link', { name: /VirginAwards 2026/ })).toHaveAttribute(
      'href',
      '/admin/galas/g1',
    )
  })

  it('el gestor de una gala ofrece pasar a la siguiente fase', async () => {
    tables.editions = [gala('voting')]
    renderAt('/admin/galas/g1', admin)
    expect(
      await screen.findByRole('button', { name: 'Pasar a «Gala» →' }, slow),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '← Volver a «Nominaciones»' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Categorías' })).toHaveAttribute('aria-selected', 'true')
  })
})
