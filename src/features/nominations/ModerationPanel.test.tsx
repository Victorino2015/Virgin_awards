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
        linked_participant_id: 'victor',
      })
    })
  })

  it('se puede quitar el vínculo', async () => {
    nominees = [{ ...nominee('Padre', 'x', null), linked_participant_id: 'ana' }]
    renderPanel()
    const select = screen.getByLabelText('Si gana, cuenta para')
    expect(select).toHaveValue('ana')
    await userEvent.selectOptions(select, '')
    await waitFor(() => {
      expect(updateNominee).toHaveBeenCalledWith('Padre', { linked_participant_id: null })
    })
  })

  it('los nominados que ya son miembros no lo muestran', () => {
    nominees = [nominee('xa', 'x', 'ana')]
    renderPanel()
    expect(screen.queryByLabelText('Si gana, cuenta para')).not.toBeInTheDocument()
  })
})
