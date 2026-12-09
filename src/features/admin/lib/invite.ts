import type { ParticipantRow } from '@/lib/database.types'

/** "Ana María" -> "anamaria" */
export function suggestUsername(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 32)
}

export function inviteMessage(origin: string, participant: ParticipantRow, code: string) {
  const link = `${origin}/registro?usuario=${encodeURIComponent(participant.username)}&codigo=${code}`
  return {
    link,
    text: `¡Hola ${participant.display_name}! 🏆 Ya puedes entrar en Virgin Awards.\nCrea tu contraseña aquí: ${link}\nUsuario: ${participant.username}\nCódigo: ${code}`,
  }
}
