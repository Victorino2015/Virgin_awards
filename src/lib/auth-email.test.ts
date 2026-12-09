import { describe, expect, it } from 'vitest'
import { usernameToEmail } from './auth-email'

describe('usernameToEmail', () => {
  it('convierte el usuario en un email interno normalizado', () => {
    expect(usernameToEmail('  Ana.G ')).toBe('ana.g@virginawards.local')
  })

  it.each(['', 'a', '-ana', 'ana garcía', 'ana@x', 'a'.repeat(33)])(
    'rechaza el usuario no válido "%s"',
    (username) => {
      expect(() => usernameToEmail(username)).toThrow(/no válido/)
    },
  )
})
