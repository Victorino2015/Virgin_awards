import { usernameToEmail } from '@/lib/auth-email'
import { getSupabase } from '@/lib/supabase'

export async function signIn(username: string, password: string): Promise<void> {
  const { error } = await getSupabase().auth.signInWithPassword({
    email: usernameToEmail(username),
    password,
  })
  if (error) throw error
}

export async function register(
  username: string,
  inviteCode: string,
  password: string,
): Promise<void> {
  const normalized = username.trim().toLowerCase()
  const { data, error } = await getSupabase().auth.signUp({
    email: usernameToEmail(normalized),
    password,
    options: { data: { username: normalized, invite_code: inviteCode.trim().toUpperCase() } },
  })
  if (error) throw error
  // Sin sesión significa que Supabase pide confirmar el email: se intenta entrar
  // para mostrar el motivo exacto.
  if (!data.session) await signIn(normalized, password)
}

export const MAX_DISPLAY_NAME = 40

/** Cambia el nombre visible de quien tiene la sesión iniciada. */
export async function updateMyDisplayName(displayName: string): Promise<void> {
  const { error } = await getSupabase().rpc('update_my_display_name', {
    p_display_name: displayName.trim(),
  })
  if (error) throw error
}

export async function changePassword(password: string): Promise<void> {
  const { error } = await getSupabase().auth.updateUser({ password })
  if (error) throw error
}
