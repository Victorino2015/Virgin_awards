import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import type { ParticipantRow } from '@/lib/database.types'
import { AuthContext, type AuthState } from '@/features/participants/auth-context'
import { createFakeSupabase } from '@/test/fake-supabase'
import { routes } from './routes'

vi.mock('@/lib/supabase', () => ({ getSupabase: () => createFakeSupabase() }))

const member: ParticipantRow = {
  id: 'p1',
  user_id: 'u1',
  username: 'ana',
  display_name: 'Ana',
  role: 'member',
  created_at: '',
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

describe('rutas', () => {
  it('sin sesión manda a la pantalla de entrar', async () => {
    const router = renderAt('/votar', null)
    expect(await screen.findByRole('button', { name: 'Entrar' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/login')
  })

  it('el registro es público', async () => {
    renderAt('/registro?usuario=ana&codigo=ABCD2345', null)
    expect(await screen.findByLabelText('Usuario')).toHaveValue('ana')
    expect(screen.getByLabelText('Código de invitación')).toHaveValue('ABCD2345')
  })

  it('un miembro ve el inicio sin enlace de admin', async () => {
    renderAt('/', member)
    expect(await screen.findByRole('heading', { name: /Hola, Ana/ })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Admin' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Abrir la ruleta' })).toBeInTheDocument()
  })

  it('un miembro no puede entrar en administración', async () => {
    renderAt('/admin', member)
    expect(
      await screen.findByText(/solo para el admin/, undefined, { timeout: 10_000 }),
    ).toBeInTheDocument()
  })

  it('el admin ve el enlace y el panel', async () => {
    renderAt('/admin', { ...member, role: 'admin' })
    expect(
      await screen.findByRole('heading', { name: 'Administración' }, { timeout: 10_000 }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Admin' })).toBeInTheDocument()
  })

  it.each([
    ['/nominar', 'Nominar'],
    ['/votar', 'Votar'],
    ['/estadisticas', 'Estadísticas'],
    ['/gala', 'Gala'],
    ['/perfil', 'Mi perfil'],
  ])('muestra %s', async (path, title) => {
    renderAt(path, member)
    // Sin edición activa algunas pantallas muestran un aviso en lugar del título
    expect(
      await screen.findByText(
        (_, element) =>
          Boolean(
            element?.tagName.match(/^H[12]$|^P$/) &&
            (element.textContent === title ||
              element.textContent.includes('No hay ninguna edición activa')),
          ),
        undefined,
        // Estadísticas y gala se cargan bajo demanda: puede tardar más de 1 s
        { timeout: 10_000 },
      ),
    ).toBeInTheDocument()
  })

  it('muestra 404 en rutas desconocidas', async () => {
    renderAt('/no-existe', member)
    expect(await screen.findByRole('heading', { name: 'Página no encontrada' })).toBeInTheDocument()
  })
})
