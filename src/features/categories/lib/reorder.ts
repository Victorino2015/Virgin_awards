/** Devuelve una copia de la lista con el elemento de `from` movido a `to`. */
export function moveItem<T>(list: readonly T[], from: number, to: number): T[] {
  const result = [...list]
  if (from < 0 || from >= list.length) return result
  const target = Math.max(0, Math.min(list.length - 1, to))
  const [item] = result.splice(from, 1) as [T]
  result.splice(target, 0, item)
  return result
}

/** Posiciones a guardar (1, 2, 3…) solo para las filas que cambian. */
export function positionChanges(
  ordered: readonly { id: string; position: number }[],
): { id: string; position: number }[] {
  return ordered
    .map((row, index) => ({ id: row.id, position: index + 1, old: row.position }))
    .filter((row) => row.position !== row.old)
    .map(({ id, position }) => ({ id, position }))
}
