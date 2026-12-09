import { NavLink, Outlet } from 'react-router'
import type { ReactNode } from 'react'

export interface NavItem {
  to: string
  label: string
  end?: boolean
}

interface LayoutProps {
  links: NavItem[]
  /** Zona derecha de la barra (usuario, salir) */
  account?: ReactNode
  /** Elementos flotantes disponibles en todas las pantallas (ruleta) */
  floating?: ReactNode
}

export function Layout({ links, account, floating }: LayoutProps) {
  return (
    <div className="flex min-h-dvh flex-col">
      <nav className="border-gold-600/60 bg-night-900/95 sticky top-0 z-20 border-b backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center gap-5 px-4 py-3">
          <NavLink
            to="/"
            className="font-display text-gold-500 shrink-0 text-lg tracking-[0.25em] sm:text-xl"
          >
            <span className="sm:hidden">VA</span>
            <span className="hidden [word-spacing:0.4em] sm:inline">Virgin Awards</span>
          </NavLink>
          <ul className="flex min-w-0 flex-1 gap-4 overflow-x-auto text-xs tracking-[0.2em] uppercase">
            {links.map((link) => (
              <li key={link.to}>
                <NavLink
                  to={link.to}
                  end={link.end ?? false}
                  className={({ isActive }) =>
                    `block border-b pt-1.5 pb-1 whitespace-nowrap transition-colors ${
                      isActive
                        ? 'border-gold-500 text-gold-300'
                        : 'hover:text-gold-300 border-transparent text-stone-400'
                    }`
                  }
                >
                  {link.label}
                </NavLink>
              </li>
            ))}
          </ul>
          {account}
        </div>
      </nav>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 pb-24">
        <Outlet />
      </main>
      {floating}
    </div>
  )
}
