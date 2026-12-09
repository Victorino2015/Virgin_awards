import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { describe, expect, it } from 'vitest'
import { routes } from './routes'

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  return router
}

describe('rutas', () => {
  it('muestra la portada en /', () => {
    renderAt('/')
    expect(screen.getByRole('heading', { level: 1, name: 'VirginAwards' })).toBeInTheDocument()
  })

  it.each([
    ['/votar', 'Votar'],
    ['/estadisticas', 'Estadísticas'],
    ['/gala', 'Gala'],
    ['/admin', 'Administración'],
  ])('muestra la pantalla de %s', (path, title) => {
    renderAt(path)
    expect(screen.getByRole('heading', { level: 1, name: title })).toBeInTheDocument()
  })

  it('muestra 404 en rutas desconocidas', () => {
    renderAt('/no-existe')
    expect(screen.getByRole('heading', { name: 'Página no encontrada' })).toBeInTheDocument()
  })

  it('navega desde el menú', async () => {
    const router = renderAt('/')
    await userEvent.click(screen.getByRole('link', { name: 'Gala' }))
    expect(router.state.location.pathname).toBe('/gala')
    expect(screen.getByRole('heading', { level: 1, name: 'Gala' })).toBeInTheDocument()
  })
})
