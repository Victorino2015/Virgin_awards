import { useMutation } from '@tanstack/react-query'
import { useState, type SubmitEvent } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router'
import { Button, ErrorAlert, TextField } from '@/shared/components'
import { register } from './api'
import { useAuth } from './auth-context'
import { AuthLayout } from './AuthLayout'

export const MIN_PASSWORD = 8

export function RegisterPage() {
  const { status } = useAuth()
  const [params] = useSearchParams()
  const [username, setUsername] = useState(params.get('usuario') ?? '')
  const [code, setCode] = useState(params.get('codigo') ?? '')
  const [password, setPassword] = useState('')
  const [repeat, setRepeat] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const signUp = useMutation({ mutationFn: () => register(username, code, password) })

  if (status === 'signed-in') return <Navigate to="/" replace />

  const onSubmit = (event: SubmitEvent) => {
    event.preventDefault()
    if (password.length < MIN_PASSWORD) {
      setFormError(`La contraseña debe tener al menos ${MIN_PASSWORD} caracteres.`)
      return
    }
    if (password !== repeat) {
      setFormError('Las contraseñas no coinciden.')
      return
    }
    setFormError(null)
    signUp.mutate()
  }

  return (
    <AuthLayout title="Crea tu acceso con el código que te dio el admin">
      <form onSubmit={onSubmit} className="space-y-4">
        <TextField
          label="Usuario"
          autoComplete="username"
          autoCapitalize="none"
          required
          value={username}
          onChange={(event) => {
            setUsername(event.target.value)
          }}
        />
        <TextField
          label="Código de invitación"
          autoCapitalize="characters"
          autoComplete="one-time-code"
          required
          className="font-mono tracking-widest uppercase"
          value={code}
          onChange={(event) => {
            setCode(event.target.value)
          }}
        />
        <TextField
          label="Contraseña"
          type="password"
          autoComplete="new-password"
          required
          hint={`Mínimo ${MIN_PASSWORD} caracteres. La eliges tú.`}
          value={password}
          onChange={(event) => {
            setPassword(event.target.value)
          }}
        />
        <TextField
          label="Repite la contraseña"
          type="password"
          autoComplete="new-password"
          required
          value={repeat}
          onChange={(event) => {
            setRepeat(event.target.value)
          }}
        />
        {formError && <ErrorAlert error={{ message: formError }} />}
        <ErrorAlert error={signUp.error} />
        <Button type="submit" className="w-full" loading={signUp.isPending}>
          Crear mi acceso
        </Button>
        <p className="text-center text-sm text-stone-400">
          ¿Ya tienes cuenta?{' '}
          <Link to="/login" className="text-gold-400 underline">
            Entra
          </Link>
        </p>
      </form>
    </AuthLayout>
  )
}
