import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { readSupabaseEnv } from './env'

/**
 * Único punto de acceso a la base de datos.
 * El cliente se crea la primera vez que se pide, para que la web (y los tests)
 * puedan arrancar aunque todavía no haya un proyecto de Supabase configurado.
 */
let client: SupabaseClient | undefined

export function getSupabase(): SupabaseClient {
  if (!client) {
    const { url, anonKey } = readSupabaseEnv()
    client = createClient(url, anonKey, {
      auth: { persistSession: true, autoRefreshToken: true },
    })
  }
  return client
}
