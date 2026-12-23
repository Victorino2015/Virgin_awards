import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { CategoryRow, NomineeRow } from '@/lib/database.types'
import { VoteCategory } from './VoteCategory'

const category: CategoryRow = {
  id: 'c1',
  edition_id: 'e1',
  slug: 'companero',
  name: 'Compañero del año',
  description: '',
  position: 1,
  status: 'voting_open',
  allowed_kinds: ['participant'],
  nominations_limit: null,
  all_members: false,
  created_at: '',
}

const nominee = (id: string, name: string, participantId: string | null): NomineeRow => ({
  id,
  category_id: 'c1',
  kind: participantId ? 'participant' : 'text',
  name,
  participant_id: participantId,
  media_url: null,
  status: 'approved',
  linked_participant_ids: null,
  merged_into_id: null,
  created_by: null,
  created_at: '',
})

const nominees = [nominee('n1', 'Ana', 'p-ana'), nominee('n2', 'Bruno', 'p-bruno')]

function setup(currentNomineeId: string | null = null, list = nominees) {
  const onVote = vi.fn()
  render(
    <VoteCategory
      category={category}
      nominees={list}
      myParticipantId="p-ana"
      currentNomineeId={currentNomineeId}
      saving={false}
      error={null}
      onVote={onVote}
    />,
  )
  return { onVote }
}

describe('VoteCategory', () => {
  it('no deja votarse a uno mismo', async () => {
    const { onVote } = setup()
    const self = screen.getByRole('radio', { name: 'Ana' })
    expect(self).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByText('No puedes votarte a ti mismo')).toBeInTheDocument()
    await userEvent.click(self)
    expect(self).toHaveAttribute('aria-checked', 'false')
    expect(screen.getByRole('button', { name: 'Votar' })).toBeDisabled()
    expect(onVote).not.toHaveBeenCalled()
  })

  it('no deja votar a un nominado vinculado con uno mismo, aunque sea con más miembros', async () => {
    const link = (id: string, name: string, ids: string[]) => ({
      ...nominee(id, name, null),
      linked_participant_ids: ids,
    })
    setup(null, [
      link('n3', 'Mi pareja', ['p-bruno', 'p-ana']),
      link('n4', 'Otra pareja', ['p-bruno', 'p-carla']),
    ])
    const mine = screen.getByRole('radio', { name: 'Mi pareja' })
    expect(mine).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByText('No puedes votar a un nominado vinculado contigo')).toBeInTheDocument()
    await userEvent.click(mine)
    expect(mine).toHaveAttribute('aria-checked', 'false')
    await userEvent.click(screen.getByRole('radio', { name: 'Otra pareja' }))
    expect(screen.getByRole('button', { name: 'Votar' })).toBeEnabled()
  })

  it('vota al nominado elegido', async () => {
    const { onVote } = setup()
    await userEvent.click(screen.getByRole('radio', { name: 'Bruno' }))
    await userEvent.click(screen.getByRole('button', { name: 'Votar' }))
    expect(onVote).toHaveBeenCalledWith('n2')
  })

  it('muestra el voto actual y solo permite guardar si cambia', () => {
    setup('n2')
    expect(screen.getByRole('radio', { name: 'Bruno' })).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByText('✓ Votado')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cambiar mi voto' })).toBeDisabled()
  })
})
