/** "Ana María López" -> "AL", "Ana" -> "AN" */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  const first = words[0] ?? ''
  const last = words.length > 1 ? (words[words.length - 1] ?? '') : ''
  const letters = last ? first.charAt(0) + last.charAt(0) : first.slice(0, 2)
  return letters.toUpperCase()
}
