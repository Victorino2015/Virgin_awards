import type { ReactNode } from 'react'

/** Separador art déco: dos líneas doradas con un texto o un rombo en medio. */
export function DecoDivider({
  children,
  className = '',
}: {
  children?: ReactNode
  className?: string
}) {
  return (
    <div
      className={`text-gold-500 flex items-center justify-center gap-3 text-xs tracking-[0.3em] uppercase ${className}`}
    >
      <span aria-hidden className="bg-gold-600/70 h-px max-w-24 flex-1" />
      {children ?? <span aria-hidden>◆</span>}
      <span aria-hidden className="bg-gold-600/70 h-px max-w-24 flex-1" />
    </div>
  )
}
