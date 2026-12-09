import { initials } from '@/shared/lib/initials'

const palette = [
  'from-amber-400 to-orange-600',
  'from-rose-400 to-pink-700',
  'from-violet-400 to-indigo-700',
  'from-sky-400 to-blue-700',
  'from-emerald-400 to-teal-700',
  'from-lime-400 to-green-700',
  'from-fuchsia-400 to-purple-700',
  'from-yellow-300 to-amber-600',
]

function hash(text: string): number {
  let value = 0
  for (const char of text) value = (value * 31 + char.charCodeAt(0)) >>> 0
  return value
}

const sizes = {
  sm: 'size-8 text-xs',
  md: 'size-12 text-base',
  lg: 'size-20 text-2xl',
  xl: 'size-32 text-5xl',
}

export function Avatar({ name, size = 'md' }: { name: string; size?: keyof typeof sizes }) {
  const color = palette[hash(name) % palette.length] ?? palette[0]
  return (
    <span
      aria-hidden
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br font-bold text-white shadow-inner ${color} ${sizes[size]}`}
    >
      {initials(name)}
    </span>
  )
}
