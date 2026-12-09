import { initials } from '@/shared/lib/initials'

const sizes = {
  sm: 'size-8 text-xs',
  md: 'size-12 text-base',
  lg: 'size-20 text-2xl',
  xl: 'size-32 text-5xl',
}

export function Avatar({ name, size = 'md' }: { name: string; size?: keyof typeof sizes }) {
  return (
    <span
      aria-hidden
      className={`border-gold-500 bg-night-700 text-gold-300 inline-flex shrink-0 items-center justify-center rounded-full border pt-[0.15em] tracking-wider ${sizes[size]}`}
    >
      {initials(name)}
    </span>
  )
}
