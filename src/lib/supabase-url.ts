/**
 * Deja solo el origen de la URL del proyecto (https://xxxx.supabase.co).
 * supabase-js añade /rest/v1, /auth/v1, etc. por su cuenta, así que una URL
 * copiada con esa ruta ("https://xxxx.supabase.co/rest/v1/") rompería las peticiones.
 */
export function normalizeSupabaseUrl(url: string): string {
  const trimmed = url.trim()
  if (!URL.canParse(trimmed)) {
    throw new Error(`VITE_SUPABASE_URL no es una URL válida: ${trimmed}`)
  }
  const parsed = new URL(trimmed)
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error(`VITE_SUPABASE_URL debe empezar por https://: ${trimmed}`)
  }
  return parsed.origin
}
