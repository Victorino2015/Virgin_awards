/**
 * Cliente de Supabase falso para tests de pantallas. Cada tabla devuelve las
 * filas indicadas (sin aplicar filtros); maybeSingle/single devuelven la primera.
 */
export function createFakeSupabase(tables: Record<string, unknown[]> = {}) {
  const query = (rows: unknown[]): unknown => {
    let single = false
    const proxy: unknown = new Proxy(
      {},
      {
        get(_target, prop) {
          if (prop === 'then') {
            const result = { data: single ? (rows[0] ?? null) : rows, error: null }
            return (resolve: (value: unknown) => void) => {
              resolve(result)
            }
          }
          return () => {
            if (prop === 'maybeSingle' || prop === 'single') single = true
            return proxy
          }
        },
      },
    )
    return proxy
  }
  return {
    from: (table: string) => query(tables[table] ?? []),
    rpc: () => query([]),
    auth: {
      getSession: () => Promise.resolve({ data: { session: null } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => undefined } } }),
      signOut: () => Promise.resolve({ error: null }),
    },
  }
}
