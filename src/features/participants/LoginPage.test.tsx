import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { AuthContext, type AuthState } from './auth-context'
import { LoginPage } from './LoginPage'

const signIn = vi.fn<(username: string, password: string) => Promise<void>>()
vi.mock('./api', () => ({ signIn: (u: string, p: string) => signIn(u, p) }))

const signedOut: AuthState = {
  status: 'signed-out',
  session: null,
  participant: null,
  isAdmin: false,
  error: null,
  signOut: () => Promise.resolve(),
}

function setup() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AuthContext value={signedOut}>
        <MemoryRouter>
          <LoginPage />
        </MemoryRouter>
      </AuthContext>
    </QueryClientProvider>,
  )
}

describe('LoginPage', () => {
  it('entra con usuario y contraseña', async () => {
    signIn.mockResolvedValueOnce()
    setup()
    await userEvent.type(screen.getByLabelText('Usuario'), 'ana')
    await userEvent.type(screen.getByLabelText('Contraseña'), 'secreta123')
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }))
    expect(signIn).toHaveBeenCalledWith('ana', 'secreta123')
  })

  it('traduce el error de credenciales', async () => {
    signIn.mockRejectedValueOnce({ message: 'Invalid login credentials' })
    setup()
    await userEvent.type(screen.getByLabelText('Usuario'), 'ana')
    await userEvent.type(screen.getByLabelText('Contraseña'), 'mala')
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Usuario o contraseña incorrectos.')
  })
})
