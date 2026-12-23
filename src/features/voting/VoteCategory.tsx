import { useState } from 'react'
import { creditedParticipants } from '@/features/stats/lib/results'
import type { CategoryRow, NomineeRow } from '@/lib/database.types'
import { Badge, Button, Card, CardTitle, ErrorAlert } from '@/shared/components'
import { NomineeCard } from './NomineeCard'

interface VoteCategoryProps {
  category: CategoryRow
  nominees: NomineeRow[]
  myParticipantId: string
  currentNomineeId: string | null
  saving: boolean
  error: unknown
  onVote: (nomineeId: string) => void
}

export function VoteCategory({
  category,
  nominees,
  myParticipantId,
  currentNomineeId,
  saving,
  error,
  onVote,
}: VoteCategoryProps) {
  const [selected, setSelected] = useState<string | null>(currentNomineeId)
  const changed = selected !== null && selected !== currentNomineeId
  const voted = currentNomineeId !== null

  return (
    <Card id={category.slug} className="scroll-mt-20 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <CardTitle>{category.name}</CardTitle>
          {category.description && (
            <p className="mt-1 text-sm text-stone-400">{category.description}</p>
          )}
        </div>
        {voted ? <Badge tone="green">✓ Votado</Badge> : <Badge tone="amber">Sin votar</Badge>}
      </div>

      {nominees.length === 0 ? (
        <p className="text-sm text-stone-400">
          Esta categoría todavía no tiene nominados aprobados.
        </p>
      ) : (
        <div role="radiogroup" aria-label={category.name} className="grid gap-3 sm:grid-cols-2">
          {nominees.map((nominee) => {
            const self = nominee.participant_id === myParticipantId
            const linked = !self && creditedParticipants(nominee).includes(myParticipantId)
            return (
              <NomineeCard
                key={nominee.id}
                nominee={nominee}
                selected={selected === nominee.id}
                disabled={self || linked}
                disabledReason={
                  self
                    ? 'No puedes votarte a ti mismo'
                    : linked
                      ? 'No puedes votar a un nominado vinculado contigo'
                      : undefined
                }
                onSelect={() => {
                  setSelected(nominee.id)
                }}
              />
            )
          })}
        </div>
      )}

      <ErrorAlert error={error} />
      {nominees.length > 0 && (
        <div className="flex flex-wrap items-center justify-end gap-3">
          {voted && !changed && (
            <span className="text-sm text-stone-400">
              Puedes cambiar tu voto mientras la votación esté abierta.
            </span>
          )}
          <Button
            disabled={!changed}
            loading={saving}
            onClick={() => {
              if (selected) onVote(selected)
            }}
          >
            {voted ? 'Cambiar mi voto' : 'Votar'}
          </Button>
        </div>
      )}
    </Card>
  )
}
