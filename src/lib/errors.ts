interface ErrorLike {
  message?: unknown
  code?: unknown
}

const knownMessages: [RegExp, string][] = [
  [/invalid login credentials/i, 'Usuario o contraseña incorrectos.'],
  [/database error saving new user/i, 'Usuario o código de invitación no válidos.'],
  [/user already registered/i, 'Este usuario ya tiene cuenta. Entra con tu contraseña.'],
  [/password should be at least/i, 'La contraseña es demasiado corta.'],
  [/signups not allowed/i, 'El registro está desactivado en Supabase. Avisa al admin.'],
  [/failed to fetch|network ?error|load failed/i, 'No hay conexión con el servidor.'],
  [/new password should be different/i, 'La contraseña nueva debe ser distinta de la actual.'],
  [/email not confirmed/i, 'Falta desactivar "Confirm email" en Supabase. Avisa al admin.'],
  [/rate limit|too many requests/i, 'Demasiados intentos. Espera un momento.'],
]

const knownCodes: Record<string, string> = {
  '23505': 'Ya existe un elemento con ese nombre.',
  '23503': 'No se puede completar: hay datos que dependen de este elemento.',
  '42501': 'No tienes permiso para hacer esto.',
  PGRST116: 'No se ha encontrado el elemento.',
}

/** Convierte cualquier error de Supabase, red o código en un mensaje para el usuario. */
export function errorMessage(error: unknown): string {
  if (!error) return 'Ha ocurrido un error inesperado.'
  const { message, code } =
    typeof error === 'object' ? (error as ErrorLike) : { message: error, code: undefined }
  const text = typeof message === 'string' ? message : ''

  for (const [pattern, translated] of knownMessages) {
    if (pattern.test(text)) return translated
  }
  // Los mensajes de los triggers ya están en español y explican el motivo
  if (code === 'P0001' && text) return text
  if (typeof code === 'string' && code in knownCodes) {
    // Los errores de permiso lanzados por nuestras funciones traen un texto mejor
    if (code === '42501' && /^[A-ZÁÉÍÓÚ]/.test(text) && !/permission denied/i.test(text)) {
      return text
    }
    return knownCodes[code] ?? text
  }
  return text || 'Ha ocurrido un error inesperado.'
}
