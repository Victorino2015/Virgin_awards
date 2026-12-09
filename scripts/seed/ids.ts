import { createHash } from 'node:crypto'

/**
 * UUID determinista a partir de una clave legible ("participant:ana").
 * Así el seed se puede repetir sin duplicar filas y los tests conocen los ids.
 */
export function seedId(key: string): string {
  const hex = createHash('sha1').update(`virginawards-seed:${key}`).digest('hex')
  const variant = ((parseInt(hex.charAt(16), 16) & 0x3) | 0x8).toString(16)
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    `5${hex.slice(13, 16)}`,
    `${variant}${hex.slice(17, 20)}`,
    hex.slice(20, 32),
  ].join('-')
}
