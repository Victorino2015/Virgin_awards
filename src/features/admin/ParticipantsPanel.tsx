import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type SubmitEvent } from 'react'
import { normalizeUsername, USERNAME_PATTERN } from '@/lib/auth-email'
import type { ParticipantRole, ParticipantRow } from '@/lib/database.types'
import { useMe } from '@/features/participants'
import {
  Alert,
  Avatar,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  ErrorAlert,
  Modal,
  PageLoader,
  SelectField,
  TextField,
} from '@/shared/components'
import { keys, useParticipants } from '@/shared/data/queries'
import { roleLabels } from '@/shared/lib/labels'
import { inviteMessage, suggestUsername } from './lib/invite'
import {
  createInvite,
  createParticipant,
  deleteParticipant,
  fetchInvites,
  resetAccess,
  updateParticipant,
} from './api'

function InviteModal({
  participant,
  code,
  onClose,
}: {
  participant: ParticipantRow
  code: string
  onClose: () => void
}) {
  const [copied, setCopied] = useState(false)
  const { text, link } = inviteMessage(window.location.origin, participant, code)

  const copy = async () => {
    await navigator.clipboard.writeText(text)
    setCopied(true)
  }

  return (
    <Modal
      open
      title={`Invitación para ${participant.display_name}`}
      onClose={onClose}
      footer={
        <>
          <a
            className="hover:bg-night-700 rounded-lg px-4 py-2 text-stone-300"
            href={`https://wa.me/?text=${encodeURIComponent(text)}`}
            target="_blank"
            rel="noreferrer"
          >
            Enviar por WhatsApp
          </a>
          <Button onClick={() => void copy()}>{copied ? '¡Copiado!' : 'Copiar mensaje'}</Button>
        </>
      }
    >
      <div className="space-y-4">
        <p className="text-sm text-stone-400">
          Envíale este código. Solo sirve una vez y no se volverá a mostrar: si se pierde, genera
          otro.
        </p>
        <div className="bg-night-900 rounded-xl py-4 text-center">
          <p className="text-xs text-stone-500">Usuario</p>
          <p className="text-lg">{participant.username}</p>
          <p className="mt-3 text-xs text-stone-500">Código</p>
          <p className="text-gold-300 font-mono text-3xl tracking-[0.3em]">{code}</p>
        </div>
        <p className="text-xs break-all text-stone-500">{link}</p>
      </div>
    </Modal>
  )
}

function ParticipantForm({
  participant,
  onSaved,
}: {
  participant?: ParticipantRow
  onSaved: (created: ParticipantRow | null) => void
}) {
  const queryClient = useQueryClient()
  const me = useMe()
  const [displayName, setDisplayName] = useState(participant?.display_name ?? '')
  const [username, setUsername] = useState(participant?.username ?? '')
  const [usernameTouched, setUsernameTouched] = useState(Boolean(participant))
  const [role, setRole] = useState<ParticipantRole>(participant?.role ?? 'member')
  const [formError, setFormError] = useState<string | null>(null)

  const save = useMutation({
    mutationFn: async (): Promise<ParticipantRow | null> => {
      if (participant) {
        await updateParticipant(participant.id, { display_name: displayName.trim(), role })
        return null
      }
      return createParticipant({
        display_name: displayName.trim(),
        username: normalizeUsername(username),
        role,
      })
    },
    onSuccess: async (created) => {
      await queryClient.invalidateQueries({ queryKey: keys.all })
      onSaved(created)
    },
  })

  const onSubmit = (event: SubmitEvent) => {
    event.preventDefault()
    if (!participant && !USERNAME_PATTERN.test(normalizeUsername(username))) {
      setFormError(
        'El usuario debe tener entre 2 y 32 caracteres: letras sin tilde, números, punto, guion o guion bajo.',
      )
      return
    }
    setFormError(null)
    save.mutate()
  }

  const editingSelf = participant?.id === me.id

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <TextField
        label="Nombre visible"
        required
        value={displayName}
        onChange={(event) => {
          setDisplayName(event.target.value)
          if (!usernameTouched) setUsername(suggestUsername(event.target.value))
        }}
      />
      <TextField
        label="Usuario"
        required
        disabled={Boolean(participant)}
        autoCapitalize="none"
        hint={
          participant
            ? 'El usuario no se puede cambiar: es con lo que entra.'
            : 'Con esto entrará. Minúsculas, sin espacios.'
        }
        value={username}
        onChange={(event) => {
          setUsernameTouched(true)
          setUsername(event.target.value)
        }}
      />
      <SelectField
        label="Rol"
        value={role}
        disabled={editingSelf}
        hint={editingSelf ? 'No puedes quitarte el rol de admin a ti mismo.' : undefined}
        onChange={(event) => {
          setRole(event.target.value as ParticipantRole)
        }}
      >
        <option value="member">{roleLabels.member}</option>
        <option value="admin">{roleLabels.admin}</option>
      </SelectField>
      {formError && <ErrorAlert error={{ message: formError }} />}
      <ErrorAlert error={save.error} />
      <div className="flex justify-end">
        <Button type="submit" loading={save.isPending}>
          {participant ? 'Guardar' : 'Añadir y generar invitación'}
        </Button>
      </div>
    </form>
  )
}

type Dialog =
  | { kind: 'create' }
  | { kind: 'edit'; participant: ParticipantRow }
  | { kind: 'invite'; participant: ParticipantRow; code: string }
  | { kind: 'reset'; participant: ParticipantRow }
  | { kind: 'delete'; participant: ParticipantRow }
  | null

export function ParticipantsPanel() {
  const me = useMe()
  const queryClient = useQueryClient()
  const participants = useParticipants()
  const invites = useQuery({ queryKey: keys.invites(), queryFn: fetchInvites })
  const [dialog, setDialog] = useState<Dialog>(null)

  const refresh = () => queryClient.invalidateQueries({ queryKey: keys.all })

  const invite = useMutation({
    mutationFn: async (participant: ParticipantRow) => ({
      participant,
      code: await createInvite(participant.id),
    }),
    onSuccess: async ({ participant, code }) => {
      await refresh()
      setDialog({ kind: 'invite', participant, code })
    },
  })
  const reset = useMutation({
    mutationFn: async (participant: ParticipantRow) => ({
      participant,
      code: await resetAccess(participant.id),
    }),
    onSuccess: async ({ participant, code }) => {
      await refresh()
      setDialog({ kind: 'invite', participant, code })
    },
  })
  const remove = useMutation({
    mutationFn: (participant: ParticipantRow) => deleteParticipant(participant.id),
    onSuccess: async () => {
      await refresh()
      setDialog(null)
    },
  })

  if (participants.isPending) return <PageLoader />
  if (participants.error) return <ErrorAlert error={participants.error} />

  const pendingInvites = new Set((invites.data ?? []).map((item) => item.participant_id))
  const list = participants.data

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-stone-400">{list.length} participantes</p>
        <Button
          onClick={() => {
            setDialog({ kind: 'create' })
          }}
        >
          Añadir participante
        </Button>
      </div>
      <ErrorAlert error={invite.error ?? reset.error} />

      <ul className="grid gap-3 sm:grid-cols-2">
        {list.map((participant) => {
          const isMe = participant.id === me.id
          const account = participant.user_id
            ? ({ tone: 'green', label: 'Con cuenta' } as const)
            : pendingInvites.has(participant.id)
              ? ({ tone: 'amber', label: 'Invitación pendiente' } as const)
              : ({ tone: 'neutral', label: 'Sin invitación' } as const)
          return (
            <li key={participant.id}>
              <Card className="flex h-full flex-col gap-3">
                <div className="flex items-center gap-3">
                  <Avatar name={participant.display_name} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">
                      {participant.display_name}{' '}
                      {isMe && <span className="text-stone-500">(tú)</span>}
                    </p>
                    <p className="truncate text-sm text-stone-400">@{participant.username}</p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    {participant.role === 'admin' && <Badge tone="gold">Admin</Badge>}
                    <Badge tone={account.tone}>{account.label}</Badge>
                  </div>
                </div>
                <div className="mt-auto flex flex-wrap gap-1">
                  {participant.user_id ? (
                    !isMe && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          reset.reset()
                          setDialog({ kind: 'reset', participant })
                        }}
                      >
                        Restablecer acceso
                      </Button>
                    )
                  ) : (
                    <Button
                      size="sm"
                      variant="secondary"
                      loading={invite.isPending && invite.variables.id === participant.id}
                      onClick={() => {
                        invite.mutate(participant)
                      }}
                    >
                      {pendingInvites.has(participant.id) ? 'Nuevo código' : 'Generar invitación'}
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setDialog({ kind: 'edit', participant })
                    }}
                  >
                    Editar
                  </Button>
                  {!isMe && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-red-300"
                      onClick={() => {
                        remove.reset()
                        setDialog({ kind: 'delete', participant })
                      }}
                    >
                      Eliminar
                    </Button>
                  )}
                </div>
              </Card>
            </li>
          )
        })}
      </ul>

      <Modal
        open={dialog?.kind === 'create' || dialog?.kind === 'edit'}
        title={dialog?.kind === 'edit' ? 'Editar participante' : 'Nuevo participante'}
        onClose={() => {
          setDialog(null)
        }}
      >
        {(dialog?.kind === 'create' || dialog?.kind === 'edit') && (
          <ParticipantForm
            participant={dialog.kind === 'edit' ? dialog.participant : undefined}
            onSaved={(created) => {
              if (created) invite.mutate(created)
              else setDialog(null)
            }}
          />
        )}
      </Modal>

      {dialog?.kind === 'invite' && (
        <InviteModal
          participant={dialog.participant}
          code={dialog.code}
          onClose={() => {
            setDialog(null)
          }}
        />
      )}

      <ConfirmDialog
        open={dialog?.kind === 'reset'}
        title="Restablecer acceso"
        confirmLabel="Restablecer"
        loading={reset.isPending}
        onCancel={() => {
          setDialog(null)
        }}
        onConfirm={() => {
          if (dialog?.kind === 'reset') reset.mutate(dialog.participant)
        }}
      >
        <p>
          Se borrará la cuenta de{' '}
          <strong>{dialog?.kind === 'reset' && dialog.participant.display_name}</strong> y recibirás
          un código nuevo para que vuelva a crear su contraseña.
        </p>
        <p className="text-sm text-stone-500">Sus nominaciones y votos se conservan.</p>
        <ErrorAlert error={reset.error} />
      </ConfirmDialog>

      <ConfirmDialog
        open={dialog?.kind === 'delete'}
        title="Eliminar participante"
        confirmLabel="Eliminar para siempre"
        danger
        loading={remove.isPending}
        onCancel={() => {
          setDialog(null)
        }}
        onConfirm={() => {
          if (dialog?.kind === 'delete') remove.mutate(dialog.participant)
        }}
      >
        <p>
          Se eliminará a{' '}
          <strong>{dialog?.kind === 'delete' && dialog.participant.display_name}</strong> junto con{' '}
          <strong>todas sus nominaciones y votos</strong>, y las candidaturas en las que aparece
          como miembro del grupo.
        </p>
        <Alert tone="warning">Esto no se puede deshacer.</Alert>
        <ErrorAlert error={remove.error} />
      </ConfirmDialog>
    </div>
  )
}
