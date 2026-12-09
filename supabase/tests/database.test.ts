// @vitest-environment node
import type { PGlite } from '@electric-sql/pglite'
import { beforeAll, describe, expect, it } from 'vitest'
import { seedData } from '../../scripts/seed/data.ts'
import { buildSeedPlan, seedIds } from '../../scripts/seed/plan.ts'
import { applySeed, asUser, createTestDb, errorOf, type Tx } from './harness.ts'

const user = (username: string) => seedIds.user(username)
const participant = (username: string) => seedIds.participant(username)
const category = (slug: string) => seedIds.category(slug)
const nominee = (slug: string, key: string) => seedIds.nominee(slug, key)

async function count(tx: Tx, sql: string, params: unknown[] = []): Promise<number> {
  const { rows } = await tx.query<{ n: number }>(
    `select count(*)::int as n from (${sql}) q`,
    params,
  )
  return rows[0]?.n ?? 0
}

async function vote(tx: Tx, voter: string, slug: string, key: string) {
  await tx.query(
    `insert into public.votes (category_id, participant_id, nominee_id) values ($1, $2, $3)
     on conflict (category_id, participant_id) do update set nominee_id = excluded.nominee_id`,
    [category(slug), participant(voter), nominee(slug, key)],
  )
}

async function setStatus(tx: Tx, slug: string, status: string) {
  await tx.query('update public.categories set status = $1::public.category_status where id = $2', [
    status,
    category(slug),
  ])
}

async function switchUser(tx: Tx, username: string) {
  await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [user(username)])
}

let db: PGlite

beforeAll(async () => {
  db = await createTestDb()
  await applySeed(db)
}, 60_000)

describe('datos de ejemplo', () => {
  it('se cargan respetando todas las reglas', async () => {
    const totals = await db.query<{ t: string; n: number }>(`
      select 'participants' t, count(*)::int n from public.participants
      union all select 'categories', count(*)::int from public.categories
      union all select 'nominees', count(*)::int from public.nominees
      union all select 'nominations', count(*)::int from public.nominations
      union all select 'votes', count(*)::int from public.votes`)
    const byTable = Object.fromEntries(totals.rows.map((r) => [r.t, r.n]))
    const expectedVotes = seedData.categories.reduce(
      (sum, c) => sum + Object.keys(c.votes ?? {}).length,
      0,
    )
    expect(byTable).toMatchObject({
      participants: seedData.participants.length,
      categories: seedData.categories.length,
      votes: expectedVotes,
    })
  })

  it('deja cada categoría en su estado final', async () => {
    const { rows } = await db.query<{ slug: string; status: string }>(
      'select slug, status from public.categories',
    )
    for (const c of seedData.categories) {
      expect(rows.find((r) => r.slug === c.slug)?.status).toBe(c.status)
    }
  })

  it('cada inserción en bloque tiene las mismas columnas en todas sus filas', () => {
    // Supabase inserta en bloque con la unión de columnas: una que falte iría como null
    for (const step of buildSeedPlan().steps) {
      if (step.kind !== 'insert') continue
      const keys = step.rows.map((row) => Object.keys(row).sort().join(','))
      expect(new Set(keys), step.table).toHaveProperty('size', 1)
    }
  })

  it('rechaza datos de ejemplo con referencias rotas', () => {
    const broken = structuredClone(seedData)
    broken.categories[0]?.nominees[0]?.nominatedBy.push('nadie')
    expect(() => buildSeedPlan(broken)).toThrow(/nadie/)
  })
})

describe('acceso sin sesión', () => {
  it('no puede leer nada', async () => {
    for (const table of ['editions', 'participants', 'categories', 'nominees', 'votes']) {
      const message = await asUser(db, null, (tx) =>
        errorOf(tx.query(`select * from public.${table}`)),
      )
      expect(message).toMatch(/permission denied/)
    }
  })
})

describe('categorías', () => {
  it('los miembros no ven los borradores, el admin sí', async () => {
    const sql = 'select * from public.categories'
    expect(await asUser(db, user('ana'), (tx) => count(tx, sql))).toBe(4)
    expect(await asUser(db, user('admin'), (tx) => count(tx, sql))).toBe(5)
  })

  it('un miembro no puede cambiar el estado de una categoría', async () => {
    const updated = await asUser(db, user('ana'), async (tx) => {
      const r = await tx.query(`update public.categories set status = 'revealed'`)
      return r.affectedRows
    })
    expect(updated).toBe(0)
  })
})

describe('participantes', () => {
  it('un miembro no puede hacerse admin', async () => {
    const updated = await asUser(db, user('ana'), async (tx) => {
      const r = await tx.query(`update public.participants set role = 'admin' where id = $1`, [
        participant('ana'),
      ])
      return r.affectedRows
    })
    expect(updated).toBe(0)
  })
})

describe('resultados ocultos', () => {
  const votesIn = (slug: string) =>
    asUser(db, user('ana'), (tx) =>
      count(tx, 'select * from public.votes where category_id = $1', [category(slug)]),
    )

  it('con la votación abierta solo se ve el voto propio', async () => {
    expect(await votesIn('mejor-video')).toBe(1)
  })

  it('con la votación cerrada siguen ocultos', async () => {
    expect(await votesIn('frase-del-ano')).toBe(1)
  })

  it('tras la revelación se ven todos los votos', async () => {
    expect(await votesIn('companero-del-ano')).toBe(8)
  })

  it('las nominaciones ajenas también se ocultan hasta la revelación', async () => {
    const own = await asUser(db, user('carla'), (tx) =>
      count(tx, 'select * from public.nominations where category_id = $1', [
        category('mejor-video'),
      ]),
    )
    const revealed = await asUser(db, user('carla'), (tx) =>
      count(tx, 'select * from public.nominations where category_id = $1', [
        category('companero-del-ano'),
      ]),
    )
    expect(own).toBe(1)
    expect(revealed).toBe(6)
  })

  it('la participación (admin) muestra quién votó sin decir a quién', async () => {
    const rows = await asUser(db, user('admin'), async (tx) => {
      const r = await tx.query<Record<string, unknown>>(
        'select * from public.get_vote_participation($1)',
        [seedIds.edition(seedData.edition.key)],
      )
      return r.rows
    })
    const inVideo = rows.filter((r) => r.category_id === category('mejor-video'))
    expect(inVideo).toHaveLength(3)
    expect(Object.keys(rows[0] ?? {})).not.toContain('nominee_id')
  })
})

describe('votación', () => {
  it('permite votar y cambiar el voto mientras está abierta', async () => {
    const chosen = await asUser(db, user('elena'), async (tx) => {
      await vote(tx, 'elena', 'mejor-video', 'karaoke')
      await vote(tx, 'elena', 'mejor-video', 'boda')
      const r = await tx.query<{ nominee_id: string }>(
        'select nominee_id from public.votes where participant_id = $1 and category_id = $2',
        [participant('elena'), category('mejor-video')],
      )
      return r.rows
    })
    expect(chosen).toEqual([{ nominee_id: nominee('mejor-video', 'boda') }])
  })

  it('no permite un segundo voto en la misma categoría', async () => {
    const message = await asUser(db, user('ana'), (tx) =>
      errorOf(
        tx.query(
          'insert into public.votes (category_id, participant_id, nominee_id) values ($1, $2, $3)',
          [category('mejor-video'), participant('ana'), nominee('mejor-video', 'boda')],
        ),
      ),
    )
    expect(message).toMatch(/duplicate key/)
  })

  it('no permite votar en nombre de otro', async () => {
    const message = await asUser(db, user('ana'), (tx) =>
      errorOf(vote(tx, 'gloria', 'mejor-video', 'boda')),
    )
    expect(message).toMatch(/row-level security/)
  })

  it('bloquea votos nuevos y cambios al cerrar la votación', async () => {
    const newVote = await asUser(db, user('dani'), (tx) =>
      errorOf(vote(tx, 'dani', 'frase-del-ano', 'ultima-ronda')),
    )
    const change = await asUser(db, user('ana'), (tx) =>
      errorOf(vote(tx, 'ana', 'frase-del-ano', 'ultima-ronda')),
    )
    const removal = await asUser(db, user('ana'), (tx) =>
      errorOf(
        tx.query('delete from public.votes where participant_id = $1 and category_id = $2', [
          participant('ana'),
          category('frase-del-ano'),
        ]),
      ),
    )
    expect(newVote).toMatch(/no está abierta/)
    expect(change).toMatch(/no está abierta/)
    expect(removal).toMatch(/ya está cerrada/)
  })

  it('nadie puede votarse a sí mismo', async () => {
    const message = await asUser(db, user('admin'), async (tx) => {
      await setStatus(tx, 'companero-del-ano', 'voting_open')
      await switchUser(tx, 'ana')
      return errorOf(vote(tx, 'ana', 'companero-del-ano', 'ana'))
    })
    expect(message).toMatch(/votarte a ti mismo/)
  })

  it('no se puede votar a un nominado pendiente de moderación', async () => {
    const message = await asUser(db, user('admin'), async (tx) => {
      await setStatus(tx, 'momento-epico', 'voting_open')
      await switchUser(tx, 'bruno')
      return errorOf(vote(tx, 'bruno', 'momento-epico', 'tren-duplicado'))
    })
    expect(message).toMatch(/no está disponible/)
  })
})

describe('nominaciones', () => {
  const propose = (tx: Tx, by: string, kind: string, name: string, status = 'approved') =>
    tx.query<{ id: string; status: string; created_by: string }>(
      `insert into public.nominees (category_id, kind, name, status, created_by)
       values ($1, $2::public.nominee_kind, $3, $4::public.nominee_status, $5)
       returning id, status, created_by`,
      [category('momento-epico'), kind, name, status, participant(by)],
    )

  it('un nominado nuevo queda pendiente y solo lo ve quien lo propuso y el admin', async () => {
    const result = await asUser(db, user('bruno'), async (tx) => {
      // Intenta colarlo como aprobado y a nombre de otro: el trigger lo corrige
      const { rows } = await tx.query<{ id: string; status: string; created_by: string }>(
        `insert into public.nominees (category_id, kind, name, status, created_by)
         values ($1, 'text', 'La siesta del viaje', 'approved', $2)
         returning id, status, created_by`,
        [category('momento-epico'), participant('carla')],
      )
      const created = rows[0]
      if (!created) throw new Error('sin fila')
      const visible = (who: string) =>
        switchUser(tx, who).then(() =>
          count(tx, 'select * from public.nominees where id = $1', [created.id]),
        )
      return {
        created,
        bruno: await visible('bruno'),
        carla: await visible('carla'),
        admin: await visible('admin'),
      }
    })
    expect(result.created.status).toBe('pending')
    expect(result.created.created_by).toBe(participant('bruno'))
    expect(result).toMatchObject({ bruno: 1, carla: 0, admin: 1 })
  })

  it('respeta los tipos admitidos por la categoría', async () => {
    const message = await asUser(db, user('bruno'), (tx) =>
      errorOf(
        tx.query(
          `insert into public.nominees (category_id, kind, name, media_url)
           values ($1, 'video', 'Un vídeo', 'https://youtu.be/x')`,
          [category('momento-epico')],
        ),
      ),
    )
    expect(message).toMatch(/no admite/)
  })

  it('no permite nominar en una categoría cerrada', async () => {
    const message = await asUser(db, user('elena'), (tx) =>
      errorOf(
        tx.query(
          'insert into public.nominations (category_id, participant_id, nominee_id) values ($1, $2, $3)',
          [
            category('frase-del-ano'),
            participant('elena'),
            nominee('frase-del-ano', 'ultima-ronda'),
          ],
        ),
      ),
    )
    expect(message).toMatch(/no están abiertas/)
  })

  it('aplica el límite de nominaciones por persona y categoría', async () => {
    // Gloria ya tiene 1 nominación en "momento épico" y el límite es 3
    const message = await asUser(db, user('gloria'), async (tx) => {
      const nominate = async (name: string) => {
        const { rows } = await propose(tx, 'gloria', 'text', name)
        await tx.query(
          'insert into public.nominations (category_id, participant_id, nominee_id) values ($1, $2, $3)',
          [category('momento-epico'), participant('gloria'), rows[0]?.id],
        )
      }
      await nominate('Segunda propuesta')
      await nominate('Tercera propuesta')
      return errorOf(nominate('Cuarta propuesta'))
    })
    expect(message).toMatch(/límite de 3/)
  })

  it('no distingue mayúsculas al detectar nombres repetidos', async () => {
    const message = await asUser(db, user('bruno'), (tx) =>
      errorOf(propose(tx, 'bruno', 'text', '  la paella GIGANTE ')),
    )
    expect(message).toMatch(/duplicate key/)
  })
})

describe('importación (saltarse reglas de fase)', () => {
  const lateVote = (tx: Tx) =>
    tx.query(
      'insert into public.votes (category_id, participant_id, nominee_id) values ($1, $2, $3)',
      [category('frase-del-ano'), participant('gloria'), nominee('frase-del-ano', 'ultima-ronda')],
    )

  it('el admin puede cargar votos de una categoría cerrada si lo activa', async () => {
    const inserted = await asUser(db, user('admin'), async (tx) => {
      await tx.query(`select set_config('virginawards.bypass_rules', 'on', true)`)
      const r = await lateVote(tx)
      return r.affectedRows
    })
    expect(inserted).toBe(1)
  })

  it('un miembro no puede activarlo', async () => {
    const message = await asUser(db, user('admin'), async (tx) => {
      await switchUser(tx, 'gloria')
      await tx.query(`select set_config('virginawards.bypass_rules', 'on', true)`)
      return errorOf(lateVote(tx))
    })
    expect(message).toMatch(/no está abierta/)
  })
})
