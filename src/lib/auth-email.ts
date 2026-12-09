/**
 * Supabase Auth exige un email, pero en VirginAwards se entra con usuario.
 * Cada usuario se traduce a un email interno que nunca recibe correos.
 * El dominio .local está reservado y no existe en internet.
 */
export const AUTH_EMAIL_DOMAIN = 'virginawards.local'

export const USERNAME_PATTERN = /^[a-z0-9][a-z0-9_.-]{1,31}$/

export function normalizeUsername(username: string): string {
  return username.trim().toLowerCase()
}

export function usernameToEmail(username: string): string {
  const normalized = normalizeUsername(username)
  if (!USERNAME_PATTERN.test(normalized)) {
    throw new Error(`Usuario no válido: "${username}"`)
  }
  return `${normalized}@${AUTH_EMAIL_DOMAIN}`
}
