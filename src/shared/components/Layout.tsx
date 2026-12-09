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
      <nav className="border-night-700 bg-night-800/90 sticky top-0 z-20 border-b backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-2.5">
          <NavLink to="/" className="font-display text-gold-400 shrink-0 text-lg">
            🏆 <span className="hidden sm:inline">VirginAwards</span>
          </NavLink>
          <ul className="flex min-w-0 flex-1 gap-1 overflow-x-auto text-sm">
            {links.map((link) => (
              <li key={link.to}>
                <NavLink
                  to={link.to}
                  end={link.end ?? false}
                  className={({ isActive }) =>
                    `block rounded-md px-3 py-1.5 whitespace-nowrap transition-colors ${
                      isActive
                        ? 'bg-gold-500 text-night-900 font-semibold'
                        : 'hover:bg-night-700 text-stone-300'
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
