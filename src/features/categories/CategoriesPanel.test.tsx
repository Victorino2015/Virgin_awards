import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CategoryRow } from '@/lib/database.types'
import { CategoriesPanel } from './CategoriesPanel'

const category = (id: string, name: string, position: number): CategoryRow => ({
  id,
  edition_id: 'e1',
  slug: id,
  name,
  description: '',
  position,
  status: 'draft',
  allowed_kinds: ['text'],
  nominations_limit: null,
  all_members: false,
  created_at: '',
})

const rows = [category('a', 'Alfa', 1), category('b', 'Beta', 2), category('c', 'Gamma', 3)]

const saveCategoryOrder = vi.fn<(ordered: CategoryRow[]) => Promise<void>>()

vi.mock('@/shared/data/queries', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useCurrentEdition: () => ({ isPending: false, data: { id: 'e1', phase: 'setup' } }),
  useCategories: () => ({ isPending: false, error: null, data: rows }),
  useNominees: () => ({ data: [] }),
}))

vi.mock('./api', () => ({
  createCategory: vi.fn(),
  updateCategory: vi.fn(),
  deleteCategory: vi.fn(),
  saveCategoryOrder: (ordered: CategoryRow[]) => saveCategoryOrder(ordered),
}))

const names = () =>
  screen
    .getAllByRole('listitem')
    .map((item) => within(item).getByText(/^(Alfa|Beta|Gamma)$/).textContent)

function setup() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <CategoriesPanel />
    </QueryClientProvider>,
  )
}

describe('CategoriesPanel: ordenar', () => {
  beforeEach(() => {
    saveCategoryOrder.mockReset().mockResolvedValue(undefined)
  })

  it('mueve sin guardar hasta pulsar «Guardar orden»', async () => {
    setup()
    expect(screen.queryByText('Guardar orden')).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Bajar Alfa' }))
    await userEvent.click(screen.getByRole('button', { name: 'Bajar Alfa' }))
    expect(names()).toEqual(['Beta', 'Gamma', 'Alfa'])
    expect(saveCategoryOrder).not.toHaveBeenCalled()

    await userEvent.click(screen.getByRole('button', { name: 'Guardar orden' }))
    expect(saveCategoryOrder.mock.calls[0]?.[0].map((c) => c.id)).toEqual(['b', 'c', 'a'])
  })

  it('«Deshacer» vuelve al orden guardado', async () => {
    setup()
    await userEvent.click(screen.getByRole('button', { name: 'Subir Gamma' }))
    expect(names()).toEqual(['Alfa', 'Gamma', 'Beta'])
    await userEvent.click(screen.getByRole('button', { name: 'Deshacer' }))
    expect(names()).toEqual(['Alfa', 'Beta', 'Gamma'])
    expect(screen.queryByText('Guardar orden')).not.toBeInTheDocument()
  })

  it('con Mayús lleva la categoría al principio', () => {
    setup()
    fireEvent.click(screen.getByRole('button', { name: 'Subir Gamma' }), { shiftKey: true })
    expect(names()).toEqual(['Gamma', 'Alfa', 'Beta'])
  })

  it('el asa se mueve con el teclado', () => {
    setup()
    const handle = screen.getByRole('button', { name: /Arrastrar Alfa/ })
    fireEvent.keyDown(handle, { key: 'End' })
    expect(names()).toEqual(['Beta', 'Gamma', 'Alfa'])
  })

  it('se arrastra con el asa', () => {
    setup()
    // jsdom no calcula tamaños: cada fila mide 50 px, una debajo de otra
    screen.getAllByRole('listitem').forEach((item, index) => {
      item.getBoundingClientRect = () => ({ top: index * 50, height: 50 }) as DOMRect
    })
    const handle = screen.getByRole('button', { name: /Arrastrar Alfa/ })
    handle.setPointerCapture = () => undefined
    fireEvent.pointerDown(handle, { pointerId: 1 })
    fireEvent.pointerMove(handle, { pointerId: 1, clientY: 130 })
    fireEvent.pointerUp(handle, { pointerId: 1 })
    expect(names()).toEqual(['Beta', 'Gamma', 'Alfa'])
  })
})
