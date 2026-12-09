import { normalizeSupabaseUrl } from './supabase-url'

export interface SupabaseEnv {
  url: string
  anonKey: string
}

/**
 * Lee y valida las variables de entorno de Supabase.
 * Lanza un error claro si faltan, en vez de fallar más tarde con una petición rota.
 */
export function readSupabaseEnv(env: Record<string, unknown> = import.meta.env): SupabaseEnv {
  const url = env.VITE_SUPABASE_URL
  const anonKey = env.VITE_SUPABASE_ANON_KEY

  if (typeof url !== 'string' || url.trim() === '') {
    throw new Error('Falta VITE_SUPABASE_URL. Copia .env.example como .env.local y rellénalo.')
  }
  if (typeof anonKey !== 'string' || anonKey.trim() === '') {
    throw new Error('Falta VITE_SUPABASE_ANON_KEY. Copia .env.example como .env.local y rellénalo.')
  }
  return { url: normalizeSupabaseUrl(url), anonKey: anonKey.trim() }
}

export function hasSupabaseEnv(env: Record<string, unknown> = import.meta.env): boolean {
  try {
    readSupabaseEnv(env)
    return true
  } catch {
    return false
  }
}
