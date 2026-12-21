import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { PGlite, type Transaction } from '@electric-sql/pglite'
import { buildSeedPlan, type SeedPlan } from '../../scripts/seed/plan.ts'

const migrationsDir = join(import.meta.dirname, '..', 'migrations')

/**
 * Lo mínimo de Supabase que necesita la migración: roles, esquema auth y
 * auth.uid() leyendo el JWT de la sesión, igual que en Supabase.
 * Como en los proyectos nuevos de Supabase, las tablas nuevas NO reciben
 * permisos automáticos: la migración tiene que concederlos.
 */
const supabaseStub = `
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  create schema auth;
  create table auth.users (
    id uuid primary key,
    email text unique,
    raw_user_meta_data jsonb not null default '{}',
    raw_app_meta_data jsonb not null default '{}'
  );
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;
  grant usage on schema auth to anon, authenticated, service_role;
  grant execute on function auth.uid() to anon, authenticated, service_role;
  grant usage on schema public to anon, authenticated, service_role;

  -- Storage: tablas y función que usan las políticas de las fotos
  create schema storage;
  create table storage.buckets (
    id text primary key,
    name text not null,
    public boolean default false,
    file_size_limit bigint,
    allowed_mime_types text[]
  );
  create table storage.objects (
    id uuid primary key default gen_random_uuid(),
    bucket_id text references storage.buckets (id),
    name text not null,
    owner uuid default auth.uid()
  );
  create function storage.foldername(name text) returns text[] language sql immutable as $$
    select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1]
  $$;
  alter table storage.objects enable row level security;
  grant usage on schema storage to anon, authenticated, service_role;
  grant select, insert, update, delete on storage.objects to anon, authenticated, service_role;
  grant execute on function storage.foldername(text) to anon, authenticated, service_role;
`

export async function applyMigrations(
  db: PGlite,
  include: (file: string) => boolean = () => true,
): Promise<void> {
  const files = readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.sql') && include(f))
    .sort()
  for (const file of files) {
    await db.exec(readFileSync(join(migrationsDir, file), 'utf8'))
  }
}

/** Base de datos con todas las migraciones o solo hasta la versión indicada. */
export async function createTestDb(upTo?: string): Promise<PGlite> {
  const db = new PGlite()
  await db.exec(supabaseStub)
  await applyMigrations(db, (file) => !upTo || file.slice(0, upTo.length) <= upTo)
  return db
}

export type Tx = Transaction

/** Ejecuta fn como un usuario con sesión (rol authenticated) y deshace al final. */
export async function asUser<T>(
  db: PGlite,
  userId: string | null,
  fn: (tx: Tx) => Promise<T>,
): Promise<T> {
  let result: T | undefined
  await db.transaction(async (tx) => {
    await tx.exec(userId ? 'set local role authenticated' : 'set local role anon')
    await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [userId ?? ''])
    result = await fn(tx)
    await tx.rollback()
  })
  return result as T
}

/** Como asUser pero conserva los cambios. */
export async function asUserCommit<T>(
  db: PGlite,
  userId: string,
  fn: (tx: Tx) => Promise<T>,
): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.exec('set local role authenticated')
    await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [userId])
    return fn(tx)
  })
}

/** Aplica el plan de seed como lo haría el script con la clave service_role. */
export async function applySeed(db: PGlite, plan: SeedPlan = buildSeedPlan()): Promise<void> {
  await db.transaction(async (tx) => {
    for (const user of plan.users) {
      // Como el seed real: cuentas creadas con la clave secreta (provisioned)
      await tx.query(
        `insert into auth.users (id, email, raw_app_meta_data) values ($1, $2, '{"provisioned": true}')`,
        [user.id, `${user.username}@virginawards.local`],
      )
    }
    await tx.exec('set local role service_role')
    for (const step of plan.steps) {
      if (step.kind === 'insert') {
        for (const row of step.rows) {
          const cols = Object.keys(row)
          const values = cols.map((c) => {
            const v = row[c]
            return Array.isArray(v) ? `{${v.join(',')}}` : v
          })
          await tx.query(
            `insert into public.${step.table} (${cols.join(', ')}) values (${cols
              .map((_, i) => `$${i + 1}`)
              .join(', ')})`,
            values,
          )
        }
      } else {
        await tx.query(
          'update public.categories set status = $1::public.category_status where id = any($2::uuid[])',
          [step.status, step.categoryIds],
        )
      }
    }
  })
}

export async function errorOf(promise: Promise<unknown>): Promise<string> {
  try {
    await promise
  } catch (error) {
    return error instanceof Error ? error.message : String(error)
  }
  throw new Error('Se esperaba un error y no lo hubo')
}

/**
 * Simula un registro con supabase.auth.signUp: GoTrue inserta en auth.users
 * con los datos que manda el navegador (nunca app_metadata).
 */
export async function signUp(
  db: PGlite,
  userId: string,
  username: string,
  inviteCode: string,
): Promise<void> {
  await db.query(
    `insert into auth.users (id, email, raw_user_meta_data)
     values ($1, $2, jsonb_build_object('username', $3::text, 'invite_code', $4::text))`,
    [userId, `${username}@virginawards.local`, username, inviteCode],
  )
}
