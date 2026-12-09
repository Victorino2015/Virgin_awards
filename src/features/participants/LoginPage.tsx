import { useMutation } from '@tanstack/react-query'
import { useState, type SubmitEvent } from 'react'
import { Link, Navigate, useLocation } from 'react-router'
import { Alert, Button, ErrorAlert, TextField } from '@/shared/components'
import { signIn } from './api'
import { useAuth } from './auth-context'
import { AuthLayout } from './AuthLayout'

export function LoginPage() {
  const { status } = useAuth()
  const location = useLocation()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const login = useMutation({
    mutationFn: () => signIn(username, password),
  })

  const from = (location.state as { from?: string } | null)?.from ?? '/'
  if (status === 'signed-in') return <Navigate to={from} replace />

  const onSubmit = (event: SubmitEvent) => {
    event.preventDefault()
    login.mutate()
  }

  return (
    <AuthLayout title="Entra con tu usuario">
      {status === 'unconfigured' ? (
        <Alert tone="warning">
          Supabase no está configurado. Copia <code>.env.example</code> como <code>.env.local</code>{' '}
          y rellena la URL y la clave.
        </Alert>
      ) : (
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
            label="Contraseña"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => {
              setPassword(event.target.value)
            }}
          />
          <ErrorAlert error={login.error} />
          <Button type="submit" className="w-full" loading={login.isPending}>
            Entrar
          </Button>
          <p className="text-center text-sm text-stone-400">
            ¿Primera vez?{' '}
            <Link to="/registro" className="text-gold-400 underline">
              Regístrate con tu código
            </Link>
          </p>
        </form>
      )}
    </AuthLayout>
  )
}
