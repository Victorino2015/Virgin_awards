import type { ReactNode } from 'react'

type Tone = 'gold' | 'neutral' | 'green' | 'blue' | 'red' | 'amber' | 'purple'

const tones: Record<Tone, string> = {
  gold: 'bg-gold-500/15 text-gold-300 ring-gold-500/40',
  neutral: 'bg-stone-500/15 text-stone-300 ring-stone-500/30',
  green: 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/30',
  blue: 'bg-sky-500/15 text-sky-300 ring-sky-500/30',
  red: 'bg-red-500/15 text-red-300 ring-red-500/30',
  amber: 'bg-amber-500/15 text-amber-300 ring-amber-500/30',
  purple: 'bg-violet-500/15 text-violet-300 ring-violet-500/30',
}

export function Badge({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ${tones[tone]}`}
    >
      {children}
    </span>
  )
}
