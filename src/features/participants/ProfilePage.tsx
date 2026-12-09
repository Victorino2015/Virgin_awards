import { useMutation } from '@tanstack/react-query'
import { useState, type SubmitEvent } from 'react'
import { roleLabels } from '@/shared/lib/labels'
import {
  Alert,
  Avatar,
  Badge,
  Button,
  Card,
  CardTitle,
  ErrorAlert,
  PageHeader,
  TextField,
} from '@/shared/components'
import { changePassword } from './api'
import { useAuth, useMe } from './auth-context'
import { MIN_PASSWORD } from './RegisterPage'

export function ProfilePage() {
  const me = useMe()
  const { signOut } = useAuth()
  const [password, setPassword] = useState('')
  const [repeat, setRepeat] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const update = useMutation({
    mutationFn: () => changePassword(password),
    onSuccess: () => {
      setPassword('')
      setRepeat('')
    },
  })

  const onSubmit = (event: SubmitEvent) => {
    event.preventDefault()
    if (password.length < MIN_PASSWORD) {
      setFormError(`Mínimo ${MIN_PASSWORD} caracteres.`)
      return
    }
    if (password !== repeat) {
      setFormError('Las contraseñas no coinciden.')
      return
    }
    setFormError(null)
    update.mutate()
  }

  return (
    <section className="space-y-6">
      <PageHeader title="Mi perfil" />
      <Card className="flex items-center gap-4">
        <Avatar name={me.display_name} size="lg" />
        <div>
          <p className="text-xl font-semibold">{me.display_name}</p>
          <p className="text-stone-400">@{me.username}</p>
          <div className="mt-1">
            <Badge tone={me.role === 'admin' ? 'gold' : 'neutral'}>{roleLabels[me.role]}</Badge>
          </div>
        </div>
      </Card>

      <Card>
        <CardTitle className="mb-4">Cambiar contraseña</CardTitle>
        <form onSubmit={onSubmit} className="max-w-sm space-y-4">
          <TextField
            label="Contraseña nueva"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(event) => {
              setPassword(event.target.value)
            }}
          />
          <TextField
            label="Repítela"
            type="password"
            autoComplete="new-password"
            value={repeat}
            onChange={(event) => {
              setRepeat(event.target.value)
            }}
          />
          {formError && <ErrorAlert error={{ message: formError }} />}
          <ErrorAlert error={update.error} />
          {update.isSuccess && <Alert tone="success">Contraseña cambiada.</Alert>}
          <Button type="submit" loading={update.isPending}>
            Guardar contraseña
          </Button>
        </form>
      </Card>

      <Button variant="secondary" onClick={() => void signOut()}>
        Salir de Virgin Awards
      </Button>
    </section>
  )
}
