import { describe, expect, it } from 'vitest'
import { hasSupabaseEnv, readSupabaseEnv } from './env'

const valid = {
  VITE_SUPABASE_URL: 'https://demo.supabase.co',
  VITE_SUPABASE_ANON_KEY: 'anon-key',
}

describe('readSupabaseEnv', () => {
  it('devuelve la configuración cuando las variables son válidas', () => {
    expect(readSupabaseEnv(valid)).toEqual({
      url: 'https://demo.supabase.co',
      anonKey: 'anon-key',
    })
  })

  it('falla si falta la URL', () => {
    expect(() => readSupabaseEnv({ ...valid, VITE_SUPABASE_URL: '' })).toThrow(/VITE_SUPABASE_URL/)
  })

  it('falla si falta la clave anon', () => {
    expect(() => readSupabaseEnv({ VITE_SUPABASE_URL: valid.VITE_SUPABASE_URL })).toThrow(
      /VITE_SUPABASE_ANON_KEY/,
    )
  })

  it('falla si la URL no es válida', () => {
    expect(() => readSupabaseEnv({ ...valid, VITE_SUPABASE_URL: 'no-es-url' })).toThrow(
      /no es una URL/,
    )
  })
})

describe('hasSupabaseEnv', () => {
  it('indica si la configuración está completa', () => {
    expect(hasSupabaseEnv(valid)).toBe(true)
    expect(hasSupabaseEnv({})).toBe(false)
  })
})
