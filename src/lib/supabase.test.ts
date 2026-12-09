import { createClient } from '@supabase/supabase-js'
import { describe, expectTypeOf, it } from 'vitest'
import type { CategoryStatus, Database } from './database.types'

// Comprueba en tiempo de compilación que los tipos encajan con supabase-js.
// No hace peticiones: createClient no conecta hasta la primera consulta.
const db = createClient<Database>('https://demo.supabase.co', 'anon-key')

describe('tipos de la base de datos', () => {
  it('tipa las consultas por tabla y columna', () => {
    const query = db.from('categories').select('id, status').eq('edition_id', 'x')
    expectTypeOf(query)
      .resolves.toHaveProperty('data')
      .toEqualTypeOf<{ id: string; status: CategoryStatus }[] | null>()
  })

  it('tipa las funciones RPC', () => {
    const rpc = db.rpc('get_vote_participation', { p_edition_id: 'x' })
    expectTypeOf(rpc)
      .resolves.toHaveProperty('data')
      .toEqualTypeOf<{ category_id: string; participant_id: string; voted_at: string }[] | null>()
  })

  it('exige las columnas obligatorias al insertar', () => {
    type VoteInsert = Database['public']['Tables']['votes']['Insert']
    expectTypeOf<{ category_id: string }>().not.toExtend<VoteInsert>()
    expectTypeOf<{
      category_id: string
      participant_id: string
      nominee_id: string
    }>().toExtend<VoteInsert>()
    // @ts-expect-error falta nominee_id
    void db.from('votes').insert({ category_id: 'c', participant_id: 'p' })
  })
})
