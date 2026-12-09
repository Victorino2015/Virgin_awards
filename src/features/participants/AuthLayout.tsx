import type { ReactNode } from 'react'

/** Marco de las pantallas sin sesión (entrar y registrarse). */
export function AuthLayout({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex min-h-dvh items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <div aria-hidden className="mb-3 text-5xl">
            🏆
          </div>
          <p className="font-display text-gold-400 text-4xl">VirginAwards</p>
          <h1 className="mt-2 text-stone-400">{title}</h1>
        </div>
        <div className="border-night-700 bg-night-800 rounded-2xl border p-6 shadow-xl">
          {children}
        </div>
      </div>
    </div>
  )
}
