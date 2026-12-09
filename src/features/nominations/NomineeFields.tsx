import type { NomineeKind, ParticipantRow } from '@/lib/database.types'
import { MediaView, SelectField, TextField } from '@/shared/components'
import { nomineeKindLabels } from '@/shared/lib/labels'
import { isValidImageUrl, parseVideoUrl } from '@/shared/lib/media'
import type { NomineeDraft } from './lib/draft'

interface NomineeFieldsProps {
  draft: NomineeDraft
  allowedKinds: NomineeKind[]
  participants: ParticipantRow[]
  onChange: (draft: NomineeDraft) => void
}

export function NomineeFields({ draft, allowedKinds, participants, onChange }: NomineeFieldsProps) {
  const set = (patch: Partial<NomineeDraft>) => {
    onChange({ ...draft, ...patch })
  }
  const previewReady =
    (draft.kind === 'video' && parseVideoUrl(draft.mediaUrl) !== null) ||
    (draft.kind === 'image' && isValidImageUrl(draft.mediaUrl))

  return (
    <div className="space-y-3">
      {allowedKinds.length > 1 && (
        <div role="radiogroup" aria-label="Tipo de nominado" className="flex flex-wrap gap-1">
          {allowedKinds.map((kind) => (
            <button
              key={kind}
              type="button"
              role="radio"
              aria-checked={draft.kind === kind}
              onClick={() => {
                set({ kind })
              }}
              className={`border border-transparent px-3 pt-1.5 pb-1 text-sm tracking-[0.12em] uppercase transition-colors ${
                draft.kind === kind
                  ? 'bg-gold-500 text-night-900 font-semibold'
                  : 'bg-night-700 hover:bg-night-600 text-stone-300'
              }`}
            >
              {nomineeKindLabels[kind]}
            </button>
          ))}
        </div>
      )}

      {draft.kind === 'participant' ? (
        <SelectField
          label="Miembro del grupo"
          value={draft.participantId}
          onChange={(event) => {
            set({ participantId: event.target.value })
          }}
        >
          <option value="">Elige…</option>
          {participants.map((participant) => (
            <option key={participant.id} value={participant.id}>
              {participant.display_name}
            </option>
          ))}
        </SelectField>
      ) : (
        <TextField
          label={draft.kind === 'text' ? 'Nominado' : 'Título'}
          placeholder={
            draft.kind === 'text' ? '"Mañana empiezo el gimnasio"' : 'El karaoke de agosto'
          }
          maxLength={140}
          value={draft.name}
          onChange={(event) => {
            set({ name: event.target.value })
          }}
        />
      )}

      {(draft.kind === 'image' || draft.kind === 'video') && (
        <TextField
          label={draft.kind === 'video' ? 'Enlace de YouTube o Vimeo' : 'Enlace a la imagen'}
          type="url"
          inputMode="url"
          placeholder="https://"
          hint={
            draft.kind === 'video'
              ? 'Sube el vídeo como «no listado» y pega aquí el enlace.'
              : 'No se guardan fotos: pega un enlace público (https://).'
          }
          value={draft.mediaUrl}
          onChange={(event) => {
            set({ mediaUrl: event.target.value })
          }}
        />
      )}

      {previewReady && (
        <MediaView
          kind={draft.kind}
          url={draft.mediaUrl}
          title={draft.name || 'Vista previa'}
          className="max-w-sm"
        />
      )}
    </div>
  )
}
