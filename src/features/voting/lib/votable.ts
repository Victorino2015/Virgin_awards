import type { NomineeRow } from '@/lib/database.types'

/** Nominados que se pueden votar: aprobados y no fusionados. */
export function votableNominees(nominees: NomineeRow[], categoryId: string): NomineeRow[] {
  return nominees.filter(
    (n) => n.category_id === categoryId && n.status === 'approved' && !n.merged_into_id,
  )
}
