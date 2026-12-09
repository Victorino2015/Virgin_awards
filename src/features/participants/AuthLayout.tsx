import type { ReactNode } from 'react'
import { DecoDivider, FramedCard } from '@/shared/components'

/** Marco de las pantallas sin sesión (entrar y registrarse). */
export function AuthLayout({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex min-h-dvh items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <DecoDivider>Los premios del grupo</DecoDivider>
          <p className="font-display text-gold-400 mt-3 text-4xl [word-spacing:0.4em]">
            Virgin Awards
          </p>
          <h1 className="mt-3 text-stone-400">{title}</h1>
        </div>
        <FramedCard>{children}</FramedCard>
      </div>
    </div>
  )
}
