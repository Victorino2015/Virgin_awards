import type { ReactNode } from 'react'
import { DecoDivider } from './DecoDivider'

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="border-gold-800 border px-6 py-10 text-center">
      <DecoDivider className="mb-4" />
      <p className="font-display text-gold-300 text-lg">{title}</p>
      {children && <div className="mt-3 text-sm text-stone-400">{children}</div>}
    </div>
  )
}
