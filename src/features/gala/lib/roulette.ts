/** Índice aleatorio uniforme usando el generador criptográfico del navegador. */
export function randomIndex(count: number): number {
  if (count <= 0) throw new Error('La ruleta necesita al menos una opción')
  const limit = Math.floor(0x1_0000_0000 / count) * count
  const buffer = new Uint32Array(1)
  let value: number
  do {
    crypto.getRandomValues(buffer)
    value = buffer[0] ?? 0
  } while (value >= limit)
  return value % count
}

/**
 * Rotación final (en grados, sentido horario) para que la ruleta, que parte
 * de `current`, dé `turns` vueltas completas y deje el centro del segmento
 * `index` bajo el puntero de arriba.
 */
export function spinTarget(current: number, index: number, count: number, turns = 5): number {
  const segment = 360 / count
  const center = index * segment + segment / 2
  const wanted = (360 - center) % 360
  const now = ((current % 360) + 360) % 360
  const delta = (wanted - now + 360) % 360
  return current + turns * 360 + delta
}

/** Segmento que queda bajo el puntero para una rotación dada. */
export function indexAt(rotation: number, count: number): number {
  const segment = 360 / count
  const pointer = (((360 - rotation) % 360) + 360) % 360
  return Math.floor(pointer / segment) % count
}

export function parseOptions(text: string): string[] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
}
