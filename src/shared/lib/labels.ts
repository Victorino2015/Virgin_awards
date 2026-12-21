import type {
  CategoryStatus,
  EditionPhase,
  NomineeKind,
  NomineeStatus,
  ParticipantRole,
} from '@/lib/database.types'

export const phaseLabels: Record<EditionPhase, string> = {
  setup: 'Preparación',
  nominations: 'Nominaciones',
  voting: 'Votación',
  gala: 'Gala',
  closed: 'Cerrada',
}

export const phaseOrder: EditionPhase[] = ['setup', 'nominations', 'voting', 'gala', 'closed']

/** Fases que recorre una gala (la preparación ya no se usa al crearlas). */
export const galaPhases: EditionPhase[] = ['nominations', 'voting', 'gala', 'closed']

/** Estado que toman las categorías nuevas según la fase de su gala. */
export const phaseCategoryStatus: Record<EditionPhase, CategoryStatus> = {
  setup: 'draft',
  nominations: 'nominations_open',
  voting: 'voting_open',
  gala: 'closed',
  closed: 'revealed',
}

export const categoryStatusLabels: Record<CategoryStatus, string> = {
  draft: 'Borrador',
  nominations_open: 'Nominaciones abiertas',
  voting_open: 'Votación abierta',
  closed: 'Cerrada',
  revealed: 'Revelada',
}

export const categoryStatusOrder: CategoryStatus[] = [
  'draft',
  'nominations_open',
  'voting_open',
  'closed',
  'revealed',
]

export const nomineeKindLabels: Record<NomineeKind, string> = {
  participant: 'Miembro del grupo',
  text: 'Texto',
  image: 'Imagen',
  video: 'Vídeo',
}

export const nomineeKinds: NomineeKind[] = ['participant', 'text', 'image', 'video']

export const nomineeStatusLabels: Record<NomineeStatus, string> = {
  pending: 'Pendiente',
  approved: 'Aprobado',
  rejected: 'Rechazado',
}

export const roleLabels: Record<ParticipantRole, string> = {
  member: 'Miembro',
  admin: 'Admin',
}
