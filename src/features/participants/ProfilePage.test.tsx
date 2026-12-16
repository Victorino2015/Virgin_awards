import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ParticipantRow } from '@/lib/database.types'
import { ProfilePage } from './ProfilePage'

const me: ParticipantRow = {
  id: 'p1',
  user_id: 'u1',
  username: 'ana',
  display_name: 'Ana',
  role: 'member',
  created_at: '',
}

const updateMyDisplayName = vi.fn<(name: string) => Promise<void>>()

vi.mock('./auth-context', () => ({
  useMe: () => me,
  useAuth: () => ({ signOut: vi.fn() }),
}))

vi.mock('./api', () => ({
  MAX_DISPLAY_NAME: 40,
  changePassword: vi.fn(),
  updateMyDisplayName: (name: string) => updateMyDisplayName(name),
}))

function setup() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ProfilePage />
    </QueryClientProvider>,
  )
  return {
    field: screen.getByLabelText(/Nombre visible/),
    save: screen.getByRole('button', { name: 'Guardar nombre' }),
  }
}

describe('ProfilePage: nombre visible', () => {
  beforeEach(() => {
    updateMyDisplayName.mockReset().mockResolvedValue(undefined)
  })

  it('no deja guardar si el nombre no cambia o está vacío', async () => {
    const { field, save } = setup()
    expect(save).toBeDisabled()
    await userEvent.clear(field)
    await userEvent.type(field, '   ')
    expect(save).toBeDisabled()
  })

  it('guarda el nombre nuevo', async () => {
    const { field, save } = setup()
    await userEvent.clear(field)
    await userEvent.type(field, 'Anita')
    await userEvent.click(save)
    expect(updateMyDisplayName).toHaveBeenCalledWith('Anita')
    expect(await screen.findByText('Nombre cambiado.')).toBeInTheDocument()
  })

  it('muestra el error del servidor', async () => {
    updateMyDisplayName.mockRejectedValue(
      new Error('El nombre puede tener como mucho 40 caracteres'),
    )
    const { field, save } = setup()
    await userEvent.type(field, 'x')
    await userEvent.click(save)
    expect(await screen.findByText(/como mucho 40/)).toBeInTheDocument()
  })
})
