import { seedData as defaultData, type CategoryStatus, type SeedData } from './data.ts'
import { seedId } from './ids.ts'

export type SeedTable =
  'editions' | 'participants' | 'categories' | 'nominees' | 'nominations' | 'votes'

export type Row = Record<string, unknown>

export type SeedStep =
  | { kind: 'insert'; table: SeedTable; rows: Row[] }
  | { kind: 'set-category-status'; categoryIds: string[]; status: CategoryStatus }

export interface SeedUser {
  id: string
  username: string
}

export interface SeedPlan {
  users: SeedUser[]
  steps: SeedStep[]
}

const ids = {
  edition: (year: number) => seedId(`edition:${year}`),
  user: (username: string) => seedId(`user:${username}`),
  participant: (username: string) => seedId(`participant:${username}`),
  category: (slug: string) => seedId(`category:${slug}`),
  nominee: (slug: string, key: string) => seedId(`nominee:${slug}:${key}`),
  nomination: (slug: string, key: string, by: string) => seedId(`nomination:${slug}:${key}:${by}`),
  vote: (slug: string, voter: string) => seedId(`vote:${slug}:${voter}`),
}

export { ids as seedIds }

const statusOrder: CategoryStatus[] = [
  'draft',
  'nominations_open',
  'voting_open',
  'closed',
  'revealed',
]

function reaches(status: CategoryStatus, step: CategoryStatus): boolean {
  return statusOrder.indexOf(status) >= statusOrder.indexOf(step)
}

/**
 * Convierte los datos de ejemplo en pasos ordenados que respetan las reglas
 * de la base de datos: se abren las nominaciones, se nomina, se abre la
 * votación, se vota y al final cada categoría queda en su estado.
 */
export function buildSeedPlan(data: SeedData = defaultData): SeedPlan {
  const editionId = ids.edition(data.edition.year)
  const byUsername = new Set(data.participants.map((p) => p.username))

  const requireUser = (username: string, context: string) => {
    if (!byUsername.has(username)) {
      throw new Error(`Usuario desconocido "${username}" en ${context}`)
    }
  }

  const steps: SeedStep[] = [
    {
      kind: 'insert',
      table: 'editions',
      rows: [
        {
          id: editionId,
          year: data.edition.year,
          name: data.edition.name,
          phase: data.edition.phase,
          is_active: true,
          nominations_per_category: data.edition.nominationsPerCategory,
        },
      ],
    },
    {
      kind: 'insert',
      table: 'participants',
      rows: data.participants.map((p) => ({
        id: ids.participant(p.username),
        user_id: ids.user(p.username),
        username: p.username,
        display_name: p.displayName,
        role: p.role,
      })),
    },
    {
      kind: 'insert',
      table: 'categories',
      rows: data.categories.map((c, index) => ({
        id: ids.category(c.slug),
        edition_id: editionId,
        slug: c.slug,
        name: c.name,
        description: c.description,
        position: index + 1,
        status: reaches(c.status, 'nominations_open') ? 'nominations_open' : 'draft',
        allowed_kinds: c.allowedKinds ?? ['participant', 'text', 'image', 'video'],
      })),
    },
  ]

  const nominees: Row[] = []
  const nominations: Row[] = []
  const votes: Row[] = []

  for (const c of data.categories) {
    const categoryId = ids.category(c.slug)
    const keys = new Set(c.nominees.map((n) => n.key))

    for (const n of c.nominees) {
      if (n.participant) requireUser(n.participant, `${c.slug}/${n.key}`)
      const [firstBy] = n.nominatedBy
      nominees.push({
        id: ids.nominee(c.slug, n.key),
        category_id: categoryId,
        kind: n.kind,
        name: n.name,
        participant_id: n.participant ? ids.participant(n.participant) : null,
        media_url: n.mediaUrl ?? null,
        status: n.status ?? 'approved',
        created_by: firstBy ? ids.participant(firstBy) : null,
      })
      for (const by of n.nominatedBy) {
        requireUser(by, `nominaciones de ${c.slug}/${n.key}`)
        nominations.push({
          id: ids.nomination(c.slug, n.key, by),
          category_id: categoryId,
          participant_id: ids.participant(by),
          nominee_id: ids.nominee(c.slug, n.key),
        })
      }
    }

    for (const [voter, key] of Object.entries(c.votes ?? {})) {
      requireUser(voter, `votos de ${c.slug}`)
      if (!keys.has(key)) throw new Error(`Nominado desconocido "${key}" en votos de ${c.slug}`)
      votes.push({
        id: ids.vote(c.slug, voter),
        category_id: categoryId,
        participant_id: ids.participant(voter),
        nominee_id: ids.nominee(c.slug, key),
      })
    }
  }

  const withStatus = (status: CategoryStatus) =>
    data.categories.filter((c) => reaches(c.status, status)).map((c) => ids.category(c.slug))

  steps.push({ kind: 'insert', table: 'nominees', rows: nominees })
  steps.push({ kind: 'insert', table: 'nominations', rows: nominations })
  steps.push({
    kind: 'set-category-status',
    categoryIds: withStatus('voting_open'),
    status: 'voting_open',
  })
  steps.push({ kind: 'insert', table: 'votes', rows: votes })
  for (const status of ['closed', 'revealed'] as const) {
    steps.push({ kind: 'set-category-status', categoryIds: withStatus(status), status })
  }

  return {
    users: data.participants.map((p) => ({ id: ids.user(p.username), username: p.username })),
    steps: steps.filter((s) => s.kind === 'insert' || s.categoryIds.length > 0),
  }
}
