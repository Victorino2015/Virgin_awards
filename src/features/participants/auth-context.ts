import type { Session } from '@supabase/supabase-js'
import { createContext, useContext } from 'react'
import type { ParticipantRow } from '@/lib/database.types'

export type AuthStatus =
  | 'unconfigured' // faltan las variables de Supabase
  | 'loading'
  | 'signed-out'
  | 'unlinked' // hay sesión pero la cuenta no está vinculada a ningún participante
  | 'signed-in'

export interface AuthState {
  status: AuthStatus
  session: Session | null
  participant: ParticipantRow | null
  isAdmin: boolean
  error: unknown
  signOut: () => Promise<void>
}

export const AuthContext = createContext<AuthState | null>(null)

export function useAuth(): AuthState {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth debe usarse dentro de <AuthProvider>')
  return value
}

/** Atajo para pantallas que solo se muestran con sesión iniciada. */
export function useMe(): ParticipantRow {
  const { participant } = useAuth()
  if (!participant) throw new Error('useMe requiere una sesión iniciada')
  return participant
}
