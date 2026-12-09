import type { CategoryStatus } from '@/lib/database.types'
import { Badge } from '@/shared/components'
import { categoryStatusLabels } from '@/shared/lib/labels'

const tones = {
  draft: 'neutral',
  nominations_open: 'blue',
  voting_open: 'green',
  closed: 'amber',
  revealed: 'gold',
} as const

export function CategoryStatusBadge({ status }: { status: CategoryStatus }) {
  return <Badge tone={tones[status]}>{categoryStatusLabels[status]}</Badge>
}
