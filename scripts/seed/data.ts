/**
 * Datos de ejemplo para desarrollo: una edición con una categoría en cada estado.
 * Los nombres son inventados. Los vídeos e imágenes son enlaces de muestra.
 */

export type NomineeKind = 'participant' | 'text' | 'image' | 'video'
export type CategoryStatus = 'draft' | 'nominations_open' | 'voting_open' | 'closed' | 'revealed'

export interface SeedParticipant {
  username: string
  displayName: string
  role: 'member' | 'admin'
}

export interface SeedNominee {
  key: string
  kind: NomineeKind
  name: string
  /** Usuario del miembro nominado, si kind = 'participant' */
  participant?: string
  mediaUrl?: string
  status?: 'pending' | 'approved' | 'rejected'
  /** Usuarios que proponen este nominado */
  nominatedBy: string[]
}

export interface SeedCategory {
  slug: string
  name: string
  description: string
  status: CategoryStatus
  allowedKinds?: NomineeKind[]
  nominees: SeedNominee[]
  /** votante -> clave del nominado */
  votes?: Record<string, string>
}

export interface SeedData {
  edition: {
    key: string
    name: string
    phase: 'setup' | 'nominations' | 'voting' | 'gala' | 'closed'
    nominationsPerCategory: number
  }
  participants: SeedParticipant[]
  categories: SeedCategory[]
}

export const seedData: SeedData = {
  edition: {
    key: 'virginawards-2026',
    name: 'VirginAwards 2026',
    phase: 'voting',
    nominationsPerCategory: 3,
  },
  participants: [
    { username: 'admin', displayName: 'Admin', role: 'admin' },
    { username: 'ana', displayName: 'Ana', role: 'member' },
    { username: 'bruno', displayName: 'Bruno', role: 'member' },
    { username: 'carla', displayName: 'Carla', role: 'member' },
    { username: 'dani', displayName: 'Dani', role: 'member' },
    { username: 'elena', displayName: 'Elena', role: 'member' },
    { username: 'fede', displayName: 'Fede', role: 'member' },
    { username: 'gloria', displayName: 'Gloria', role: 'member' },
  ],
  categories: [
    {
      slug: 'companero-del-ano',
      name: 'Compañero del año',
      description: 'Quien más ha estado ahí cuando hacía falta.',
      status: 'revealed',
      allowedKinds: ['participant'],
      nominees: [
        {
          key: 'ana',
          kind: 'participant',
          name: 'Ana',
          participant: 'ana',
          nominatedBy: ['bruno', 'carla', 'elena'],
        },
        {
          key: 'dani',
          kind: 'participant',
          name: 'Dani',
          participant: 'dani',
          nominatedBy: ['ana', 'fede'],
        },
        {
          key: 'gloria',
          kind: 'participant',
          name: 'Gloria',
          participant: 'gloria',
          nominatedBy: ['dani'],
        },
      ],
      votes: {
        admin: 'ana',
        bruno: 'ana',
        carla: 'dani',
        dani: 'ana',
        elena: 'gloria',
        fede: 'ana',
        gloria: 'dani',
        ana: 'dani',
      },
    },
    {
      slug: 'frase-del-ano',
      name: 'Frase del año',
      description: 'La frase que más se ha repetido en el grupo.',
      status: 'closed',
      allowedKinds: ['text'],
      nominees: [
        {
          key: 'manana-empiezo',
          kind: 'text',
          name: '"Mañana empiezo el gimnasio"',
          nominatedBy: ['ana', 'dani'],
        },
        {
          key: 'cinco-minutos',
          kind: 'text',
          name: '"Llego en cinco minutos"',
          nominatedBy: ['bruno', 'gloria', 'fede'],
        },
        {
          key: 'ultima-ronda',
          kind: 'text',
          name: '"Esta es la última ronda"',
          nominatedBy: ['carla'],
        },
      ],
      votes: {
        ana: 'cinco-minutos',
        bruno: 'ultima-ronda',
        carla: 'cinco-minutos',
        elena: 'manana-empiezo',
        fede: 'cinco-minutos',
      },
    },
    {
      slug: 'mejor-video',
      name: 'Mejor vídeo del año',
      description: 'El vídeo que más veces se ha reenviado. Se reproduce al votar.',
      status: 'voting_open',
      allowedKinds: ['video'],
      nominees: [
        {
          key: 'karaoke',
          kind: 'video',
          name: 'El karaoke de agosto',
          mediaUrl: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
          nominatedBy: ['elena', 'carla'],
        },
        {
          key: 'barbacoa',
          kind: 'video',
          name: 'La barbacoa que acabó en lluvia',
          mediaUrl: 'https://vimeo.com/76979871',
          nominatedBy: ['fede'],
        },
        {
          key: 'boda',
          kind: 'video',
          name: 'El baile de la boda',
          mediaUrl: 'https://www.youtube.com/watch?v=ScMzIvxBSi4',
          nominatedBy: ['ana', 'bruno'],
        },
      ],
      votes: {
        ana: 'karaoke',
        bruno: 'boda',
        dani: 'karaoke',
      },
    },
    {
      slug: 'momento-epico',
      name: 'Momento épico',
      description: 'Ese momento que todavía se cuenta. Texto o foto (enlace).',
      status: 'nominations_open',
      allowedKinds: ['text', 'image'],
      nominees: [
        {
          key: 'tren',
          kind: 'text',
          name: 'Perder el último tren por una foto',
          nominatedBy: ['gloria'],
        },
        {
          key: 'paella',
          kind: 'image',
          name: 'La paella gigante',
          mediaUrl: 'https://placehold.co/800x600/png?text=Paella',
          nominatedBy: ['carla', 'dani'],
        },
        {
          key: 'tren-duplicado',
          kind: 'text',
          name: 'El último tren',
          status: 'pending',
          nominatedBy: ['ana'],
        },
      ],
    },
    {
      slug: 'premio-sorpresa',
      name: 'Premio sorpresa',
      description: 'Solo se revela en la gala.',
      status: 'draft',
      nominees: [],
    },
  ],
}
