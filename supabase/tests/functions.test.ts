// @vitest-environment node
import type { PGlite } from '@electric-sql/pglite'
import { beforeAll, describe, expect, it } from 'vitest'
import { seedData } from '../../scripts/seed/data.ts'
import { seedIds } from '../../scripts/seed/plan.ts'
import {
  applyMigrations,
  applySeed,
  asUser,
  asUserCommit,
  createTestDb,
  errorOf,
  signUp,
  type Tx,
} from './harness.ts'

const user = (username: string) => seedIds.user(username)
const participant = (username: string) => seedIds.participant(username)
const category = (slug: string) => seedIds.category(slug)
const nominee = (slug: string, key: string) => seedIds.nominee(slug, key)
const editionId = seedIds.edition(seedData.edition.key)

let db: PGlite
let counter = 0
const newUserId = () => `00000000-0000-4000-8000-${String(++counter).padStart(12, '0')}`

async function scalar<T>(tx: Tx, sql: string, params: unknown[] = []): Promise<T> {
  const { rows } = await tx.query<{ v: T }>(sql, params)
  return rows[0]?.v as T
}

/** El admin da de alta a un participante y genera su invitación. */
async function invite(username: string): Promise<{ participantId: string; code: string }> {
  return asUserCommit(db, user('admin'), async (tx) => {
    const participantId = await scalar<string>(
      tx,
      `insert into public.participants (username, display_name) values ($1, $2) returning id as v`,
      [username, username.toUpperCase()],
    )
    const code = await scalar<string>(tx, 'select public.admin_create_invite($1) as v', [
      participantId,
    ])
    return { participantId, code }
  })
}

async function linkedUser(participantId: string): Promise<string | null> {
  const { rows } = await db.query<{ user_id: string | null }>(
    'select user_id from public.participants where id = $1',
    [participantId],
  )
  return rows[0]?.user_id ?? null
}

beforeAll(async () => {
  db = await createTestDb()
  await applySeed(db)
}, 60_000)

describe('invitaciones y registro', () => {
  it('genera un código legible de 8 caracteres', async () => {
    const { code } = await invite('hugo')
    expect(code).toMatch(/^[A-HJ-NP-Z2-9]{8}$/)
  })

  it('el registro con usuario y código válidos vincula la cuenta y gasta el código', async () => {
    const { participantId, code } = await invite('irene')
    const userId = newUserId()
    await signUp(db, userId, 'irene', code.toLowerCase())
    expect(await linkedUser(participantId)).toBe(userId)

    const { rows } = await db.query(
      'select * from public.participant_invites where participant_id = $1',
      [participantId],
    )
    expect(rows).toHaveLength(0)
  })

  it('un código no sirve dos veces', async () => {
    const { code } = await invite('jaime')
    const userId = newUserId()
    await signUp(db, userId, 'jaime', code)
    // Aunque la cuenta desaparezca, el código ya se gastó
    await db.query('delete from auth.users where id = $1', [userId])
    expect(await errorOf(signUp(db, newUserId(), 'jaime', code))).toMatch(/no válidos/)
  })

  it('rechaza códigos incorrectos, usuarios desconocidos y registros libres', async () => {
    await invite('karen')
    expect(await errorOf(signUp(db, newUserId(), 'karen', 'AAAAAAAA'))).toMatch(/no válidos/)
    expect(await errorOf(signUp(db, newUserId(), 'nadie', 'AAAAAAAA'))).toMatch(/no válidos/)
    expect(
      await errorOf(
        db.query(`insert into auth.users (id, email) values ($1, 'cualquiera@gmail.com')`, [
          newUserId(),
        ]),
      ),
    ).toMatch(/no válidos/)
  })

  it('el código de otro participante no sirve', async () => {
    await invite('lucas')
    const { code } = await invite('marta')
    expect(await errorOf(signUp(db, newUserId(), 'lucas', code))).toMatch(/no válidos/)
  })

  it('un miembro no puede generar invitaciones ni leerlas', async () => {
    const message = await asUser(db, user('ana'), (tx) =>
      errorOf(tx.query('select public.admin_create_invite($1)', [participant('bruno')])),
    )
    expect(message).toMatch(/Solo el admin/)
    const visible = await asUser(db, user('ana'), async (tx) => {
      const r = await tx.query('select * from public.participant_invites')
      return r.rows.length
    })
    expect(visible).toBe(0)
  })

  it('no genera invitación para quien ya tiene cuenta', async () => {
    const message = await asUser(db, user('admin'), (tx) =>
      errorOf(tx.query('select public.admin_create_invite($1)', [participant('ana')])),
    )
    expect(message).toMatch(/ya tiene cuenta/)
  })

  it('restablecer acceso borra la cuenta, conserva los votos y da un código nuevo', async () => {
    const votesBefore = await db.query('select * from public.votes where participant_id = $1', [
      participant('fede'),
    ])
    const code = await asUserCommit(db, user('admin'), (tx) =>
      scalar<string>(tx, 'select public.admin_reset_access($1) as v', [participant('fede')]),
    )
    expect(await linkedUser(participant('fede'))).toBeNull()
    const { rows: authRows } = await db.query('select * from auth.users where id = $1', [
      user('fede'),
    ])
    expect(authRows).toHaveLength(0)
    const votesAfter = await db.query('select * from public.votes where participant_id = $1', [
      participant('fede'),
    ])
    expect(votesAfter.rows).toHaveLength(votesBefore.rows.length)

    const userId = newUserId()
    await signUp(db, userId, 'fede', code)
    expect(await linkedUser(participant('fede'))).toBe(userId)
  })

  it('eliminar a un participante borra también su cuenta y sus votos', async () => {
    await asUserCommit(db, user('admin'), (tx) =>
      tx.query('select public.admin_delete_participant($1)', [participant('gloria')]),
    )
    const left = await db.query<{ n: number }>(
      `select (select count(*) from auth.users where id = $1)
            + (select count(*) from public.votes where participant_id = $2) as n`,
      [user('gloria'), participant('gloria')],
    )
    expect(Number(left.rows[0]?.n)).toBe(0)
  })

  it('el admin no puede eliminarse a sí mismo', async () => {
    const message = await asUser(db, user('admin'), (tx) =>
      errorOf(tx.query('select public.admin_delete_participant($1)', [participant('admin')])),
    )
    expect(message).toMatch(/eliminarte a ti mismo/)
  })

  it('el admin no puede restablecer su propio acceso', async () => {
    const message = await asUser(db, user('admin'), (tx) =>
      errorOf(tx.query('select public.admin_reset_access($1)', [participant('admin')])),
    )
    expect(message).toMatch(/propio acceso/)
  })
})

describe('fases', () => {
  const statuses = (tx: Tx) =>
    tx
      .query<{ slug: string; status: string }>('select slug, status from public.categories')
      .then((r) => Object.fromEntries(r.rows.map((row) => [row.slug, row.status])))

  it('abrir la votación abre todas las categorías, también los borradores, salvo las reveladas', async () => {
    const result = await asUser(db, user('admin'), async (tx) => {
      await tx.query(`select public.admin_set_phase($1, 'voting')`, [editionId])
      return statuses(tx)
    })
    expect(result).toEqual({
      'companero-del-ano': 'revealed',
      'frase-del-ano': 'voting_open',
      'mejor-video': 'voting_open',
      'momento-epico': 'voting_open',
      'premio-sorpresa': 'voting_open',
    })
  })

  it('la gala cierra la votación y el cierre final revela todo', async () => {
    const result = await asUser(db, user('admin'), async (tx) => {
      await tx.query(`select public.admin_set_phase($1, 'gala')`, [editionId])
      const gala = await statuses(tx)
      await tx.query(`select public.admin_set_phase($1, 'closed')`, [editionId])
      return { gala, closed: await statuses(tx) }
    })
    expect(result.gala['mejor-video']).toBe('closed')
    expect(result.gala['companero-del-ano']).toBe('revealed')
    expect(result.closed['mejor-video']).toBe('revealed')
    expect(result.closed['premio-sorpresa']).toBe('revealed')
  })

  it('un miembro no puede cambiar la fase', async () => {
    const message = await asUser(db, user('ana'), (tx) =>
      errorOf(tx.query(`select public.admin_set_phase($1, 'closed')`, [editionId])),
    )
    expect(message).toMatch(/Solo el admin/)
  })

  it('admite varias galas a la vez, que empiezan en nominaciones', async () => {
    const phases = await asUser(db, user('admin'), async (tx) => {
      await tx.query(`insert into public.editions (name) values ('Viaje a Lisboa'), ('Navidad')`)
      const r = await tx.query<{ phase: string }>(
        `select phase from public.editions where name in ('Viaje a Lisboa', 'Navidad')`,
      )
      return r.rows.map((row) => row.phase)
    })
    expect(phases).toEqual(['nominations', 'nominations'])
  })

  it('la participación solo la ven los miembros con la gala cerrada', async () => {
    const count = (who: string) =>
      asUser(db, user(who), (tx) =>
        scalar<number>(tx, 'select count(*)::int as v from public.get_vote_participation($1)', [
          editionId,
        ]),
      )
    expect(await count('ana')).toBe(0)
    expect(await count('admin')).toBeGreaterThan(0)

    const closed = await asUser(db, user('admin'), async (tx) => {
      await tx.query(`select public.admin_set_phase($1, 'closed')`, [editionId])
      await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [user('ana')])
      return scalar<number>(
        tx,
        'select count(*)::int as v from public.get_vote_participation($1)',
        [editionId],
      )
    })
    expect(closed).toBeGreaterThan(0)
  })
})

describe('categorías con todos los miembros', () => {
  const create = (tx: Tx, status: string) =>
    scalar<string>(
      tx,
      `insert into public.categories (edition_id, slug, name, status, all_members, allowed_kinds)
       values ($1, 'miembro-del-ano', 'Miembro del año', $2::public.category_status, true,
               array['text']::public.nominee_kind[])
       returning id as v`,
      [editionId, status],
    )

  it('todos los miembros entran como candidatos aprobados', async () => {
    const result = await asUser(db, user('admin'), async (tx) => {
      const id = await create(tx, 'voting_open')
      const nominees = await tx.query<{ status: string; kind: string }>(
        'select status, kind from public.nominees where category_id = $1',
        [id],
      )
      const kinds = await scalar<string>(
        tx,
        'select allowed_kinds::text as v from public.categories where id = $1',
        [id],
      )
      const members = await scalar<number>(tx, 'select count(*)::int as v from public.participants')
      return { nominees: nominees.rows, kinds, members }
    })
    expect(result.nominees).toHaveLength(result.members)
    expect(new Set(result.nominees.map((n) => `${n.kind}:${n.status}`))).toEqual(
      new Set(['participant:approved']),
    )
    expect(result.kinds).toBe('{participant}')
  })

  it('un miembro nuevo también entra', async () => {
    const found = await asUser(db, user('admin'), async (tx) => {
      const id = await create(tx, 'voting_open')
      const newcomer = await scalar<string>(
        tx,
        `insert into public.participants (username, display_name) values ('ivan', 'Iván') returning id as v`,
      )
      return scalar<number>(
        tx,
        'select count(*)::int as v from public.nominees where category_id = $1 and participant_id = $2',
        [id, newcomer],
      )
    })
    expect(found).toBe(1)
  })

  it('nadie puede nominar en ellas', async () => {
    const message = await asUser(db, user('admin'), async (tx) => {
      const id = await create(tx, 'nominations_open')
      await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [user('ana')])
      return errorOf(
        tx.query(`select public.propose_nominee($1, 'participant', null, $2)`, [
          id,
          participant('bruno'),
        ]),
      )
    })
    expect(message).toMatch(/no se nomina/)
  })

  it('se vota a un miembro, pero no a uno mismo', async () => {
    const outcome = await asUser(db, user('admin'), async (tx) => {
      const id = await create(tx, 'voting_open')
      const target = (username: string) =>
        scalar<string>(
          tx,
          'select id as v from public.nominees where category_id = $1 and participant_id = $2',
          [id, participant(username)],
        )
      const bruno = await target('bruno')
      const self = await target('ana')
      await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [user('ana')])
      await tx.query(
        'insert into public.votes (category_id, participant_id, nominee_id) values ($1, $2, $3)',
        [id, participant('ana'), bruno],
      )
      const selfVote = await errorOf(
        tx.query('update public.votes set nominee_id = $1 where category_id = $2', [self, id]),
      )
      return selfVote
    })
    expect(outcome).toMatch(/votarte a ti mismo/)
  })
})

describe('proponer nominados', () => {
  const propose = (tx: Tx, kind: string, name: string | null, participantId?: string) =>
    scalar<string>(tx, `select public.propose_nominee($1, $2::public.nominee_kind, $3, $4) as v`, [
      category('momento-epico'),
      kind,
      name,
      participantId ?? null,
    ])

  it('crea un nominado pendiente y otro miembro puede sumarse escribiéndolo distinto', async () => {
    const result = await asUser(db, user('bruno'), async (tx) => {
      const first = await propose(tx, 'text', 'El viaje a Lisboa')
      await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [user('elena')])
      const second = await propose(tx, 'text', '  el VIAJE a lisboa ')
      const visibleToElena = await tx.query<{ status: string }>(
        'select status from public.nominees where id = $1',
        [first],
      )
      await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [user('admin')])
      const nominations = await tx.query('select * from public.nominations where nominee_id = $1', [
        first,
      ])
      return { first, second, visibleToElena: visibleToElena.rows, count: nominations.rows.length }
    })
    expect(result.second).toBe(result.first)
    expect(result.visibleToElena).toEqual([{ status: 'pending' }])
    expect(result.count).toBe(2)
  })

  it('no deja nominar dos veces al mismo', async () => {
    const message = await asUser(db, user('carla'), (tx) =>
      errorOf(propose(tx, 'image', 'La paella gigante')),
    )
    expect(message).toMatch(/Ya has nominado/)
  })

  it('a un miembro del grupo lo nombra con su nombre visible', async () => {
    const name = await asUser(db, user('admin'), async (tx) => {
      await tx.query(
        `update public.categories set allowed_kinds = '{participant,text,image}' where id = $1`,
        [category('momento-epico')],
      )
      await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [user('dani')])
      const id = await propose(tx, 'participant', null, participant('elena'))
      return scalar<string>(tx, 'select name as v from public.nominees where id = $1', [id])
    })
    expect(name).toBe('Elena')
  })

  it('un nominado fusionado redirige al que se conservó', async () => {
    const result = await asUser(db, user('admin'), async (tx) => {
      await tx.query('select public.admin_merge_nominees($1, $2)', [
        nominee('momento-epico', 'tren-duplicado'),
        nominee('momento-epico', 'tren'),
      ])
      await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [user('bruno')])
      return propose(tx, 'text', 'El último tren')
    })
    expect(result).toBe(nominee('momento-epico', 'tren'))
  })

  it('no deja proponer en una categoría cerrada', async () => {
    const message = await asUser(db, user('ana'), (tx) =>
      errorOf(
        tx.query(`select public.propose_nominee($1, 'text', 'Algo')`, [category('frase-del-ano')]),
      ),
    )
    expect(message).toMatch(/no están abiertas/)
  })
})

describe('quitar una nominación', () => {
  const as = (tx: Tx, who: string) =>
    tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [user(who)])
  const propose = (tx: Tx, name: string) =>
    scalar<string>(tx, `select public.propose_nominee($1, 'text', $2) as v`, [
      category('momento-epico'),
      name,
    ])
  /** Quita la nominación de esa persona, con su sesión. */
  const withdraw = async (tx: Tx, who: string, nomineeId: string) => {
    await as(tx, who)
    const id = await scalar<string>(
      tx,
      'select id as v from public.nominations where nominee_id = $1 and participant_id = $2',
      [nomineeId, participant(who)],
    )
    return scalar<string[]>(tx, 'select public.withdraw_nomination($1) as v', [id])
  }
  /** Lo que ve el admin en la moderación. */
  const exists = async (tx: Tx, nomineeId: string) => {
    await as(tx, 'admin')
    const n = await scalar<number>(
      tx,
      'select count(*)::int as v from public.nominees where id = $1',
      [nomineeId],
    )
    return n === 1
  }

  it.each(['bruno', 'admin'])('si era la única, el nominado desaparece (%s)', async (who) => {
    await asUser(db, user(who), async (tx) => {
      const id = await propose(tx, 'Me he confundido')
      await as(tx, 'admin')
      await tx.query(`update public.nominees set status = 'approved' where id = $1`, [id])
      await withdraw(tx, who, id)
      expect(await exists(tx, id)).toBe(false)
    })
  })

  it('si alguien más lo nominó, se queda hasta que se quite el último', async () => {
    await asUser(db, user('bruno'), async (tx) => {
      const id = await propose(tx, 'El viaje a Lisboa')
      await as(tx, 'elena')
      await propose(tx, 'El viaje a Lisboa')
      await withdraw(tx, 'bruno', id)
      expect(await exists(tx, id)).toBe(true)
      await withdraw(tx, 'elena', id)
      expect(await exists(tx, id)).toBe(false)
    })
  })

  it('devuelve la foto para borrarla y elimina también los duplicados fusionados', async () => {
    await asUser(db, user('bruno'), async (tx) => {
      const photo = `storage:${participant('bruno')}/00000000-0000-4000-8000-000000000abc.webp`
      const id = await scalar<string>(
        tx,
        `select public.propose_nominee($1, 'image', 'Foto mala', null, $2) as v`,
        [category('momento-epico'), photo],
      )
      const duplicate = await propose(tx, 'Foto malísima')
      await as(tx, 'admin')
      await tx.query('select public.admin_merge_nominees($1, $2)', [duplicate, id])
      expect(await withdraw(tx, 'bruno', id)).toEqual([photo])
      expect(await exists(tx, id)).toBe(false)
      expect(await exists(tx, duplicate)).toBe(false)
    })
  })

  it('conserva los que añadió el admin a mano y los retirados', async () => {
    await asUser(db, user('admin'), async (tx) => {
      const manual = await scalar<string>(
        tx,
        `insert into public.nominees (category_id, kind, name, status)
         values ($1, 'text', 'Añadido a mano', 'approved') returning id as v`,
        [category('momento-epico')],
      )
      await as(tx, 'bruno')
      await propose(tx, 'Añadido a mano')
      const rejected = await propose(tx, 'Retirado')
      await as(tx, 'admin')
      await tx.query(`update public.nominees set status = 'rejected' where id = $1`, [rejected])
      await withdraw(tx, 'bruno', manual)
      await withdraw(tx, 'bruno', rejected)
      expect(await exists(tx, manual)).toBe(true)
      expect(await exists(tx, rejected)).toBe(true)
    })
  })

  it('no se puede quitar la de otro ni con las nominaciones cerradas', async () => {
    await asUser(db, user('bruno'), async (tx) => {
      const id = await propose(tx, 'El viaje a Lisboa')
      const nomination = await scalar<string>(
        tx,
        'select id as v from public.nominations where nominee_id = $1',
        [id],
      )
      await as(tx, 'elena')
      await tx.query('select public.withdraw_nomination($1)', [nomination])
      expect(await exists(tx, id)).toBe(true)
      expect(
        await scalar<number>(
          tx,
          'select count(*)::int as v from public.nominations where id = $1',
          [nomination],
        ),
      ).toBe(1)
      await tx.query(`update public.categories set status = 'voting_open' where id = $1`, [
        category('momento-epico'),
      ])
      await as(tx, 'bruno')
      expect(
        await errorOf(tx.query('select public.withdraw_nomination($1)', [nomination])),
      ).toMatch(/no están abiertas/)
    })
  })
})

describe('fusionar duplicados', () => {
  it('mueve nominaciones y votos al nominado que se conserva', async () => {
    const result = await asUser(db, user('admin'), async (tx) => {
      await tx.query('select public.admin_merge_nominees($1, $2)', [
        nominee('mejor-video', 'boda'),
        nominee('mejor-video', 'karaoke'),
      ])
      const votes = await tx.query<{ nominee_id: string }>(
        'select nominee_id from public.votes where participant_id = $1 and category_id = $2',
        [participant('bruno'), category('mejor-video')],
      )
      const nominations = await scalar<number>(
        tx,
        'select count(*)::int as v from public.nominations where nominee_id = $1',
        [nominee('mejor-video', 'karaoke')],
      )
      const source = await tx.query<{ status: string; merged_into_id: string }>(
        'select status, merged_into_id from public.nominees where id = $1',
        [nominee('mejor-video', 'boda')],
      )
      return { votes: votes.rows, nominations, source: source.rows[0] }
    })
    expect(result.votes).toEqual([{ nominee_id: nominee('mejor-video', 'karaoke') }])
    expect(result.nominations).toBe(4)
    expect(result.source).toEqual({
      status: 'rejected',
      merged_into_id: nominee('mejor-video', 'karaoke'),
    })
  })

  it('no deja de saltarse las reglas después de fusionar', async () => {
    const message = await asUser(db, user('admin'), async (tx) => {
      await tx.query('select public.admin_merge_nominees($1, $2)', [
        nominee('mejor-video', 'barbacoa'),
        nominee('mejor-video', 'karaoke'),
      ])
      return errorOf(
        tx.query(
          'insert into public.votes (category_id, participant_id, nominee_id) values ($1, $2, $3)',
          [
            category('frase-del-ano'),
            participant('admin'),
            nominee('frase-del-ano', 'ultima-ronda'),
          ],
        ),
      )
    })
    expect(message).toMatch(/no está abierta/)
  })

  it('solo lo puede hacer el admin', async () => {
    const message = await asUser(db, user('ana'), (tx) =>
      errorOf(
        tx.query('select public.admin_merge_nominees($1, $2)', [
          nominee('mejor-video', 'boda'),
          nominee('mejor-video', 'karaoke'),
        ]),
      ),
    )
    expect(message).toMatch(/Solo el admin/)
  })
})

describe('fotos', () => {
  const path = (owner: string) => `${owner}/00000000-0000-4000-8000-000000000abc.webp`
  const upload = (tx: Tx, name: string) =>
    tx.query(`insert into storage.objects (bucket_id, name) values ('nominee-photos', $1)`, [name])

  it('cada miembro sube solo a su carpeta', async () => {
    const result = await asUser(db, user('ana'), async (tx) => {
      await upload(tx, path(participant('ana')))
      return errorOf(upload(tx, path(participant('bruno'))))
    })
    expect(result).toMatch(/row-level security/)
  })

  it('los miembros ven las fotos y sin sesión no', async () => {
    const seen = await asUser(db, user('ana'), async (tx) => {
      await upload(tx, path(participant('ana')))
      await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [user('bruno')])
      const bruno = await scalar<number>(tx, 'select count(*)::int as v from storage.objects')
      await tx.exec('set local role anon')
      await tx.query(`select set_config('request.jwt.claim.sub', '', true)`)
      const anon = await scalar<number>(tx, 'select count(*)::int as v from storage.objects')
      return { bruno, anon }
    })
    expect(seen).toEqual({ bruno: 1, anon: 0 })
  })

  it('un nominado acepta una foto subida, pero no rutas raras', async () => {
    const insert = (tx: Tx, url: string) =>
      tx.query(
        `insert into public.nominees (category_id, kind, name, media_url, status)
         values ($1, 'image', $2, $3, 'approved')`,
        [category('momento-epico'), `Foto ${url.length}`, url],
      )
    const result = await asUser(db, user('admin'), async (tx) => {
      await insert(tx, `storage:${path(participant('ana'))}`)
      return errorOf(insert(tx, 'storage:../../secretos.png'))
    })
    expect(result).toMatch(/nominees_media_url_check/)
  })
})

describe('nombre visible propio', () => {
  const nameOf = async (tx: Tx, username: string) =>
    scalar<string>(tx, 'select display_name as v from public.participants where id = $1', [
      participant(username),
    ])

  it('cada miembro cambia solo su propio nombre, recortando espacios', async () => {
    await asUser(db, user('ana'), async (tx) => {
      await tx.query('select public.update_my_display_name($1)', ['  Anita  '])
      expect(await nameOf(tx, 'ana')).toBe('Anita')
      expect(await nameOf(tx, 'bruno')).toBe('Bruno')
    })
  })

  it('rechaza nombres vacíos o demasiado largos', async () => {
    await asUser(db, user('ana'), async (tx) => {
      expect(await errorOf(tx.query('select public.update_my_display_name($1)', ['   ']))).toMatch(
        /Escribe un nombre/,
      )
    })
    await asUser(db, user('ana'), async (tx) => {
      expect(
        await errorOf(tx.query('select public.update_my_display_name($1)', ['a'.repeat(41)])),
      ).toMatch(/40 caracteres/)
    })
  })

  it('sin sesión no se puede usar', async () => {
    await asUser(db, null, async (tx) => {
      expect(
        await errorOf(tx.query('select public.update_my_display_name($1)', ['Nadie'])),
      ).not.toBe('')
    })
  })

  it('un miembro sigue sin poder editar la tabla directamente', async () => {
    await asUser(db, user('ana'), async (tx) => {
      await tx.query(`update public.participants set role = 'admin' where id = $1`, [
        participant('ana'),
      ])
      expect(
        await scalar<string>(tx, 'select role::text as v from public.participants where id = $1', [
          participant('ana'),
        ]),
      ).toBe('member')
    })
  })
})

describe('nominados vinculados a miembros', () => {
  const add = (tx: Tx, name: string) =>
    scalar<string>(
      tx,
      `insert into public.nominees (category_id, kind, name, status)
       values ($1, 'text', $2, 'approved') returning id as v`,
      [category('momento-epico'), name],
    )
  const setLinks = (tx: Tx, id: string, usernames: string[]) =>
    tx.query('update public.nominees set linked_participant_ids = $1::uuid[] where id = $2', [
      `{${usernames.map(participant).join(',')}}`,
      id,
    ])
  const linksOf = (tx: Tx, id: string) =>
    scalar<string[] | null>(
      tx,
      'select linked_participant_ids as v from public.nominees where id = $1',
      [id],
    )

  it('el admin vincula a varios, sin repetidos, y puede quitarlos todos', async () => {
    await asUser(db, user('admin'), async (tx) => {
      const id = await add(tx, 'La pareja')
      await setLinks(tx, id, ['bruno', 'ana', 'ana'])
      expect(await linksOf(tx, id)).toEqual([participant('ana'), participant('bruno')])
      await setLinks(tx, id, [])
      expect(await linksOf(tx, id)).toBeNull()
    })
  })

  it('al fusionar se conservan los vínculos', async () => {
    await asUser(db, user('admin'), async (tx) => {
      const source = await add(tx, 'El padre de Ana')
      const target = await add(tx, 'Padre de Ana')
      await setLinks(tx, source, ['ana'])
      await tx.query('select public.admin_merge_nominees($1, $2)', [source, target])
      expect(await linksOf(tx, target)).toEqual([participant('ana')])
    })
  })

  const openVoting = (tx: Tx) =>
    tx.query(`update public.categories set status = 'voting_open' where id = $1`, [
      category('momento-epico'),
    ])
  const loginAs = (tx: Tx, username: string) =>
    tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [user(username)])
  const vote = (tx: Tx, username: string, nomineeId: string) =>
    tx.query(
      `insert into public.votes (category_id, participant_id, nominee_id) values ($1, $2, $3)
       on conflict (category_id, participant_id) do update set nominee_id = excluded.nominee_id`,
      [category('momento-epico'), participant(username), nomineeId],
    )
  const votedBy = (tx: Tx, username: string) =>
    scalar<string>(
      tx,
      'select nominee_id as v from public.votes where category_id = $1 and participant_id = $2',
      [category('momento-epico'), participant(username)],
    )

  it('un miembro vinculado no puede votarlo, pero sí a otro', async () => {
    const error = await asUser(db, user('admin'), async (tx) => {
      const mine = await add(tx, 'La pareja')
      const other = await add(tx, 'Otra pareja')
      await setLinks(tx, mine, ['ana', 'bruno'])
      await setLinks(tx, other, ['bruno'])
      await openVoting(tx)
      await loginAs(tx, 'ana')
      await vote(tx, 'ana', other)
      expect(await votedBy(tx, 'ana')).toBe(other)
      return errorOf(vote(tx, 'ana', mine))
    })
    expect(error).toMatch(/vinculado contigo/)
  })

  it('un voto anterior al vínculo se conserva, también al fusionar', async () => {
    await asUser(db, user('admin'), async (tx) => {
      const source = await add(tx, 'La pareja')
      const target = await add(tx, 'La parejita')
      await openVoting(tx)
      await loginAs(tx, 'ana')
      await vote(tx, 'ana', source)
      await loginAs(tx, 'admin')
      await setLinks(tx, source, ['ana'])
      await setLinks(tx, target, ['ana'])
      await tx.query('select public.admin_merge_nominees($1, $2)', [source, target])
      await loginAs(tx, 'ana')
      expect(await votedBy(tx, 'ana')).toBe(target)
    })
  })

  it('al borrar un miembro se quita del vínculo y quedan los demás', async () => {
    await asUser(db, user('admin'), async (tx) => {
      const id = await add(tx, 'La pareja')
      await setLinks(tx, id, ['ana', 'bruno'])
      await tx.query('select public.admin_delete_participant($1)', [participant('ana')])
      expect(await linksOf(tx, id)).toEqual([participant('bruno')])
    })
  })

  it('un nominado de tipo miembro no admite vínculo', async () => {
    const error = await asUser(db, user('admin'), (tx) =>
      errorOf(setLinks(tx, nominee('companero-del-ano', 'ana'), ['ana'])),
    )
    expect(error).toMatch(/nominees_linked_participants_check/)
  })

  it('un miembro no puede ponerlo ni al proponer ni después', async () => {
    await asUser(db, user('admin'), async (tx) => {
      await tx.query(`update public.categories set status = 'nominations_open' where id = $1`, [
        category('momento-epico'),
      ])
      await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [user('bruno')])
      await tx.query(
        `insert into public.nominees (category_id, kind, name, linked_participant_ids)
         values ($1, 'text', 'Trampa', array[$2::uuid])`,
        [category('momento-epico'), participant('bruno')],
      )
      const id = await scalar<string>(
        tx,
        `select id as v from public.nominees where name = 'Trampa'`,
      )
      expect(await linksOf(tx, id)).toBeNull()
      await setLinks(tx, id, ['bruno'])
      expect(await linksOf(tx, id)).toBeNull()
    })
  })
})

describe('migración a varios vínculos', () => {
  it('conserva el vínculo único que ya había', async () => {
    const old = await createTestDb('20261221010000')
    await old.exec(`
      insert into public.editions (id, name) values ('00000000-0000-4000-9000-000000000001', 'G');
      insert into public.participants (id, username, display_name)
        values ('00000000-0000-4000-9000-000000000002', 'victor', 'Víctor');
      insert into public.categories (id, edition_id, slug, name)
        values ('00000000-0000-4000-9000-000000000003', '00000000-0000-4000-9000-000000000001', 'p', 'P');
      insert into public.nominees (category_id, kind, name, linked_participant_id)
        values ('00000000-0000-4000-9000-000000000003', 'text', 'El padre de Víctor',
                '00000000-0000-4000-9000-000000000002');
    `)
    await applyMigrations(old, (file) => file > '20261221010000_vincular_nominados.sql')
    const { rows } = await old.query('select linked_participant_ids from public.nominees')
    expect(rows).toEqual([{ linked_participant_ids: ['00000000-0000-4000-9000-000000000002'] }])
  }, 60_000)
})
