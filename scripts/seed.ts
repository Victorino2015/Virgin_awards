/**
 * Carga los datos de ejemplo en un proyecto de Supabase.
 *
 *   npm run db:seed            crea los datos (falla si ya existen)
 *   npm run db:seed -- --reset borra los datos de ejemplo y los vuelve a crear
 *
 * Necesita en .env.local (nunca en el frontend):
 *   VITE_SUPABASE_URL           URL del proyecto
 *   SUPABASE_SERVICE_ROLE_KEY   clave service_role (Project Settings > API)
 *   SEED_PASSWORD               contraseña común para los usuarios de ejemplo
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { usernameToEmail } from '../src/lib/auth-email.ts'
import { seedData } from './seed/data.ts'
import { buildSeedPlan, seedIds, type SeedPlan } from './seed/plan.ts'

function requireEnv(name: string): string {
  const value = process.env[name]
  if (!value) {
    console.error(`Falta la variable ${name} en .env.local`)
    process.exit(1)
  }
  return value
}

async function ensureUsers(db: SupabaseClient, plan: SeedPlan, password: string) {
  for (const user of plan.users) {
    const email = usernameToEmail(user.username)
    const { error } = await db.auth.admin.createUser({
      id: user.id,
      email,
      password,
      email_confirm: true,
      user_metadata: { username: user.username },
    })
    if (!error) {
      console.log(`  usuario creado: ${user.username}`)
      continue
    }
    // Si ya existe, se actualiza la contraseña para que coincida con SEED_PASSWORD
    const { error: updateError } = await db.auth.admin.updateUserById(user.id, { password })
    if (updateError) {
      throw new Error(`No se pudo crear ni actualizar ${user.username}: ${error.message}`)
    }
    console.log(`  usuario existente actualizado: ${user.username}`)
  }
}

async function reset(db: SupabaseClient, plan: SeedPlan) {
  const editionId = seedIds.edition(seedData.edition.year)
  // Borrar la edición elimina en cascada categorías, nominados, nominaciones y votos
  const { error: editionError } = await db.from('editions').delete().eq('id', editionId)
  if (editionError) throw editionError

  const participantIds = seedData.participants.map((p) => seedIds.participant(p.username))
  const { error: participantsError } = await db
    .from('participants')
    .delete()
    .in('id', participantIds)
  if (participantsError) throw participantsError

  for (const user of plan.users) {
    await db.auth.admin.deleteUser(user.id)
  }
  console.log('Datos de ejemplo anteriores borrados.')
}

async function run(db: SupabaseClient, plan: SeedPlan) {
  for (const step of plan.steps) {
    if (step.kind === 'insert') {
      const { error } = await db.from(step.table).insert(step.rows)
      if (error) throw new Error(`Error insertando en ${step.table}: ${error.message}`)
      console.log(`  ${step.table}: ${step.rows.length} filas`)
    } else {
      const { error } = await db
        .from('categories')
        .update({ status: step.status })
        .in('id', step.categoryIds)
      if (error) throw new Error(`Error cambiando estado a ${step.status}: ${error.message}`)
      console.log(`  categorías -> ${step.status}: ${step.categoryIds.length}`)
    }
  }
}

async function main() {
  const url = requireEnv('VITE_SUPABASE_URL')
  const serviceKey = requireEnv('SUPABASE_SERVICE_ROLE_KEY')
  const password = requireEnv('SEED_PASSWORD')
  if (password.length < 8) {
    console.error('SEED_PASSWORD debe tener al menos 8 caracteres')
    process.exit(1)
  }

  const db = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const plan = buildSeedPlan()

  if (process.argv.includes('--reset')) {
    await reset(db, plan)
  } else {
    const { data, error } = await db
      .from('editions')
      .select('id')
      .eq('year', seedData.edition.year)
      .maybeSingle()
    if (error) throw error
    if (data) {
      console.error(
        `Ya existe la edición ${seedData.edition.year}. Usa "npm run db:seed -- --reset" para recrearla.`,
      )
      process.exit(1)
    }
  }

  console.log('Creando usuarios...')
  await ensureUsers(db, plan, password)
  console.log('Creando datos...')
  await run(db, plan)
  console.log(
    `Listo. Entra con cualquiera de: ${plan.users.map((u) => u.username).join(', ')} (contraseña SEED_PASSWORD).`,
  )
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
})
