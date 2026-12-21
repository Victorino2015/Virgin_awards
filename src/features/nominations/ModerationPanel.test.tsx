import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { NomineeRow } from '@/lib/database.types'
import { category, nominee, person } from '@/features/stats/lib/fixtures'
import { updateNominee } from './api'
import { ModerationPanel } from './ModerationPanel'

let nominees: NomineeRow[] = []

vi.mock('./api')
vi.mock('@/features/participants', () => ({ useMe: () => ({ id: 'admin' }) }))
vi.mock('@/shared/data/queries', () => {
  const ok = (data: unknown) => ({ data, isPending: false, error: null })
  return {
    keys: { all: ['va'] },
    useCurrentEdition: () => ok({ id: 'e' }),
    useCategories: () => ok([category('x', 'voting_open')]),
    useNominees: () => ok(nominees),
    useNominations: () => ok([]),
    useParticipants: () => ok([person('victor'), person('ana')]),
  }
})

const renderPanel = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ModerationPanel />
    </QueryClientProvider>,
  )

describe('vincular un nominado con un miembro', () => {
  beforeEach(() => {
    vi.mocked(updateNominee).mockReset().mockResolvedValue()
  })

  it('el admin elige para quién cuenta, también con la votación abierta', async () => {
    nominees = [nominee('El padre de Víctor', 'x', null)]
    renderPanel()
    await userEvent.selectOptions(screen.getByLabelText('Si gana, cuenta para'), 'victor')
    await waitFor(() => {
      expect(updateNominee).toHaveBeenCalledWith('El padre de Víctor', {
        linked_participant_ids: ['victor'],
      })
    })
  })

  it('admite varios miembros, como en una pareja', async () => {
    nominees = [{ ...nominee('Pareja', 'x', null), linked_participant_ids: ['ana'] }]
    renderPanel()
    await userEvent.selectOptions(screen.getByLabelText('Si gana, cuenta para'), 'victor')
    await waitFor(() => {
      expect(updateNominee).toHaveBeenCalledWith('Pareja', {
        linked_participant_ids: ['ana', 'victor'],
      })
    })
  })

  it('se puede quitar a uno y dejar al otro', async () => {
    nominees = [{ ...nominee('Pareja', 'x', null), linked_participant_ids: ['ana', 'victor'] }]
    renderPanel()
    await userEvent.click(screen.getByRole('button', { name: 'Quitar a ANA' }))
    await waitFor(() => {
      expect(updateNominee).toHaveBeenCalledWith('Pareja', { linked_participant_ids: ['victor'] })
    })
  })

  it('los nominados que ya son miembros no lo muestran', () => {
    nominees = [nominee('xa', 'x', 'ana')]
    renderPanel()
    expect(screen.queryByLabelText('Si gana, cuenta para')).not.toBeInTheDocument()
  })
})

describe('estados y filtros', () => {
  beforeEach(() => {
    vi.mocked(updateNominee).mockReset().mockResolvedValue()
    nominees = [
      nominee('Pepa', 'x', null, 'pending'),
      nominee('Aurora', 'x', null, 'approved'),
      nominee('Rita', 'x', null, 'rejected'),
      { ...nominee('Fusi', 'x', null, 'rejected'), merged_into_id: 'Aurora' },
    ]
  })

  const shown = () =>
    ['Pepa', 'Aurora', 'Rita', 'Fusi'].filter((name) => screen.queryByText(name) !== null)

  it('filtra por estado y separa los fusionados de los rechazados', async () => {
    renderPanel()
    expect(shown()).toEqual(['Pepa', 'Aurora', 'Rita', 'Fusi'])
    for (const [filter, name] of [
      ['Pendientes (1)', 'Pepa'],
      ['Aprobados (1)', 'Aurora'],
      ['Rechazados (1)', 'Rita'],
      ['Fusionados (1)', 'Fusi'],
    ] as const) {
      await userEvent.click(screen.getByRole('button', { name: filter }))
      expect(shown()).toEqual([name])
    }
  })

  it('un pendiente se puede rechazar sin aprobarlo antes', async () => {
    renderPanel()
    await userEvent.click(screen.getByRole('button', { name: 'Pendientes (1)' }))
    expect(screen.getByRole('button', { name: 'Aprobar' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Rechazar' }))
    await waitFor(() => {
      expect(updateNominee).toHaveBeenCalledWith('Pepa', { status: 'rejected' })
    })
  })

  it('un rechazado solo se puede volver a aprobar', async () => {
    renderPanel()
    await userEvent.click(screen.getByRole('button', { name: 'Rechazados (1)' }))
    expect(screen.queryByRole('button', { name: 'Rechazar' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Aprobar' }))
    await waitFor(() => {
      expect(updateNominee).toHaveBeenCalledWith('Rita', { status: 'approved' })
    })
  })
})
