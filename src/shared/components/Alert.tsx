import type { ReactNode } from 'react'
import { errorMessage } from '@/lib/errors'

type Tone = 'error' | 'info' | 'success' | 'warning'

const tones: Record<Tone, string> = {
  error: 'border-red-800/70 bg-red-950/50 text-red-200',
  info: 'border-sky-800/60 bg-sky-950/40 text-sky-200',
  success: 'border-emerald-800/60 bg-emerald-950/40 text-emerald-200',
  warning: 'border-amber-700/60 bg-amber-950/40 text-amber-200',
}

export function Alert({
  tone = 'info',
  children,
  className = '',
}: {
  tone?: Tone
  children: ReactNode
  className?: string
}) {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`rounded-lg border p-3 text-sm ${tones[tone]} ${className}`}
    >
      {children}
    </div>
  )
}

export function ErrorAlert({ error, className }: { error: unknown; className?: string }) {
  if (!error) return null
  return (
    <Alert tone="error" className={className}>
      {errorMessage(error)}
    </Alert>
  )
}
