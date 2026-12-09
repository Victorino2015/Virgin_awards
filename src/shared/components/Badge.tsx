import type { ReactNode } from 'react'

type Tone = 'gold' | 'neutral' | 'green' | 'blue' | 'red' | 'amber' | 'purple'

const tones: Record<Tone, string> = {
  gold: 'text-gold-300 border-gold-600',
  neutral: 'text-stone-300 border-stone-600',
  green: 'text-emerald-300 border-emerald-700',
  blue: 'text-sky-300 border-sky-700',
  red: 'text-red-300 border-red-700',
  amber: 'text-amber-300 border-amber-700',
  purple: 'text-violet-300 border-violet-700',
}

export function Badge({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span
      className={`inline-flex items-center border px-2 pt-[3px] pb-0.5 text-[11px] tracking-[0.15em] whitespace-nowrap uppercase ${tones[tone]}`}
    >
      {children}
    </span>
  )
}
