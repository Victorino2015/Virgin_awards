import type { ReactNode } from 'react'

export function EmptyState({
  icon = '🎬',
  title,
  children,
}: {
  icon?: string
  title: string
  children?: ReactNode
}) {
  return (
    <div className="border-night-700 rounded-xl border border-dashed px-6 py-10 text-center">
      <div aria-hidden className="mb-2 text-4xl">
        {icon}
      </div>
      <p className="font-display text-gold-300 text-lg">{title}</p>
      {children && <div className="mt-2 text-sm text-stone-400">{children}</div>}
    </div>
  )
}
