import type { Session } from '@supabase/supabase-js'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { ParticipantRow } from '@/lib/database.types'
import { hasSupabaseEnv } from '@/lib/env'
import { getSupabase } from '@/lib/supabase'
import { keys } from '@/shared/data/queries'
import { AuthContext, type AuthState } from './auth-context'

export function AuthProvider({ children }: { children: ReactNode }) {
  const configured = hasSupabaseEnv()
  const queryClient = useQueryClient()
  const [session, setSession] = useState<Session | null>(null)
  const [sessionLoaded, setSessionLoaded] = useState(!configured)

  useEffect(() => {
    if (!configured) return
    const supabase = getSupabase()
    void supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setSessionLoaded(true)
    })
    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next)
      setSessionLoaded(true)
    })
    return () => {
      data.subscription.unsubscribe()
    }
  }, [configured])

  const userId = session?.user.id
  const participantQuery = useQuery({
    queryKey: [...keys.all, 'me', userId],
    enabled: Boolean(userId),
    queryFn: async (): Promise<ParticipantRow | null> => {
      const { data, error } = await getSupabase()
        .from('participants')
        .select('*')
        .eq('user_id', userId ?? '')
        .maybeSingle()
      if (error) throw error
      return data
    },
  })

  const signOut = useCallback(async () => {
    await getSupabase().auth.signOut()
    queryClient.clear()
  }, [queryClient])

  const value = useMemo<AuthState>(() => {
    const participant = participantQuery.data ?? null
    let status: AuthState['status']
    if (!configured) status = 'unconfigured'
    else if (!sessionLoaded) status = 'loading'
    else if (!session) status = 'signed-out'
    else if (participantQuery.isPending) status = 'loading'
    else if (!participant) status = 'unlinked'
    else status = 'signed-in'

    return {
      status,
      session,
      participant,
      isAdmin: participant?.role === 'admin',
      error: participantQuery.error,
      signOut,
    }
  }, [
    configured,
    sessionLoaded,
    session,
    participantQuery.data,
    participantQuery.isPending,
    participantQuery.error,
    signOut,
  ])

  return <AuthContext value={value}>{children}</AuthContext>
}
