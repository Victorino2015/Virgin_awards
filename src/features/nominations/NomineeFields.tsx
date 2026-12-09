import { useMutation } from '@tanstack/react-query'
import { useRef } from 'react'
import type { NomineeKind, ParticipantRow } from '@/lib/database.types'
import { useMe } from '@/features/participants'
import { Button, ErrorAlert, MediaView, SelectField, TextField } from '@/shared/components'
import { uploadPhoto } from '@/shared/data/photos'
import { nomineeKindLabels } from '@/shared/lib/labels'
import { isStoredPhoto, isValidImageUrl, parseVideoUrl } from '@/shared/lib/media'
import type { NomineeDraft } from './lib/draft'

/** Subir una foto desde el móvil o el ordenador (se comprime antes de subirla). */
function PhotoPicker({ value, onUploaded }: { value: string; onUploaded: (url: string) => void }) {
  const me = useMe()
  const input = useRef<HTMLInputElement>(null)
  const upload = useMutation({
    mutationFn: (file: File) => uploadPhoto(file, me.id),
    onSuccess: onUploaded,
  })
  const uploaded = isStoredPhoto(value)

  return (
    <div className="space-y-2">
      <input
        ref={input}
        type="file"
        accept="image/*"
        className="sr-only"
        aria-label="Elegir foto"
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ''
          if (file) upload.mutate(file)
        }}
      />
      <Button
        variant="secondary"
        loading={upload.isPending}
        onClick={() => {
          input.current?.click()
        }}
      >
        {upload.isPending ? 'Subiendo…' : uploaded ? 'Cambiar foto' : 'Subir foto'}
      </Button>
      <ErrorAlert error={upload.error} />
    </div>
  )
}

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

      {draft.kind === 'image' && (
        <>
          <PhotoPicker
            value={draft.mediaUrl}
            onUploaded={(url) => {
              set({ mediaUrl: url })
            }}
          />
          {!isStoredPhoto(draft.mediaUrl) && (
            <TextField
              label="O pega un enlace a la imagen"
              type="url"
              inputMode="url"
              placeholder="https://"
              value={draft.mediaUrl}
              onChange={(event) => {
                set({ mediaUrl: event.target.value })
              }}
            />
          )}
        </>
      )}

      {draft.kind === 'video' && (
        <TextField
          label="Enlace de YouTube o Vimeo"
          type="url"
          inputMode="url"
          placeholder="https://"
          hint="Sube el vídeo como «no listado» y pega aquí el enlace."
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
