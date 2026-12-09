import { NavLink, Outlet } from 'react-router'

const links = [
  { to: '/', label: 'Inicio', end: true },
  { to: '/votar', label: 'Votar' },
  { to: '/estadisticas', label: 'Estadísticas' },
  { to: '/gala', label: 'Gala' },
  { to: '/admin', label: 'Admin' },
] as const

export function Layout() {
  return (
    <div className="flex min-h-dvh flex-col">
      <nav className="border-night-700 bg-night-800/80 sticky top-0 z-10 border-b backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center gap-4 overflow-x-auto px-4 py-3">
          <span className="font-display text-gold-400 shrink-0 text-lg">VirginAwards</span>
          <ul className="flex gap-1 text-sm">
            {links.map((link) => (
              <li key={link.to}>
                <NavLink
                  to={link.to}
                  end={'end' in link ? link.end : false}
                  className={({ isActive }) =>
                    `block rounded-md px-3 py-1.5 whitespace-nowrap transition-colors ${
                      isActive ? 'bg-gold-500 text-night-900' : 'hover:bg-night-700 text-stone-300'
                    }`
                  }
                >
                  {link.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      </nav>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
        <Outlet />
      </main>
    </div>
  )
}
