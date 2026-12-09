/**
 * Cliente de Supabase falso para tests de pantallas: cualquier cadena de
 * consulta devuelve una lista vacía (o null si acaba en maybeSingle/single).
 */
export function createFakeSupabase() {
  const query = (): unknown => {
    let single = false
    const proxy: unknown = new Proxy(
      {},
      {
        get(_target, prop) {
          if (prop === 'then') {
            const result = { data: single ? null : [], error: null }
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
    from: () => query(),
    rpc: () => query(),
    auth: {
      getSession: () => Promise.resolve({ data: { session: null } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => undefined } } }),
      signOut: () => Promise.resolve({ error: null }),
    },
  }
}
