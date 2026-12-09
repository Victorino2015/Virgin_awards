import { describe, expect, it } from 'vitest'
import type { ParticipantRow } from '@/lib/database.types'
import { inviteMessage, suggestUsername } from './invite'

describe('invitaciones', () => {
  it('sugiere un usuario a partir del nombre', () => {
    expect(suggestUsername('Ana María López')).toBe('anamarialopez')
  })

  it('arma el enlace de registro con usuario y código', () => {
    const participant = { username: 'ana', display_name: 'Ana' } as ParticipantRow
    const { link, text } = inviteMessage('https://va.pages.dev', participant, 'ABCD2345')
    expect(link).toBe('https://va.pages.dev/registro?usuario=ana&codigo=ABCD2345')
    expect(text).toContain('Código: ABCD2345')
  })
})
