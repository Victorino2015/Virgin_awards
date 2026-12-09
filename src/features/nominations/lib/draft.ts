import type { NomineeKind } from '@/lib/database.types'
import { isValidImageUrl, parseVideoUrl } from '@/shared/lib/media'

export interface NomineeDraft {
  kind: NomineeKind
  name: string
  participantId: string
  mediaUrl: string
}

export function emptyDraft(kind: NomineeKind): NomineeDraft {
  return { kind, name: '', participantId: '', mediaUrl: '' }
}

/** Devuelve el motivo por el que el nominado no es válido, o null si lo es. */
export function validateDraft(draft: NomineeDraft): string | null {
  switch (draft.kind) {
    case 'participant':
      return draft.participantId ? null : 'Elige a un miembro del grupo.'
    case 'text':
      return draft.name.trim() ? null : 'Escribe el nominado.'
    case 'image':
      if (!draft.name.trim()) return 'Ponle un título a la imagen.'
      return isValidImageUrl(draft.mediaUrl)
        ? null
        : 'Sube una foto o pega un enlace que empiece por https://'
    case 'video':
      if (!draft.name.trim()) return 'Ponle un título al vídeo.'
      return parseVideoUrl(draft.mediaUrl)
        ? null
        : 'Pega un enlace de YouTube o Vimeo (puede ser no listado).'
  }
}
