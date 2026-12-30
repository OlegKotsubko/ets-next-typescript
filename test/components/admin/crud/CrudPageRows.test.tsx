import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest'
import { render, screen, fireEvent, within } from '@testing-library/react'
import { assetsEntityDef } from '@/lib/entities/assets'
import { videosEntityDef } from '@/lib/entities/videos'
import { playersEntityDef } from '@/lib/entities/players'
import type { EntityDef } from '@/lib/entities/types'
import { CrudPage } from '@/components/admin/crud/CrudPage'

vi.setConfig({ testTimeout: 20_000 })

const copyText = vi.hoisted(() => vi.fn())
const push = vi.hoisted(() => vi.fn())
vi.mock('@/lib/clipboard', () => ({ copyText }))
vi.mock('next/navigation', async (original) => ({
  ...await original<typeof import('next/navigation')>(),
  useParams: () => ({}),
  useRouter: () => ({ push }),
}))

// jsdom has no layout, so give the grid a width or it draws no cells.
const width = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth')
beforeAll(() => {
  for (const p of ['clientWidth', 'offsetWidth', 'clientHeight', 'offsetHeight']) {
    Object.defineProperty(HTMLElement.prototype, p, { configurable: true, value: 1400 })
  }
})
afterAll(() => {
  if (width) Object.defineProperty(HTMLElement.prototype, 'clientWidth', width)
})

function renderTable(def: EntityDef<any>, row: object) {
  const mutation = () => [vi.fn()]
  render(<CrudPage projectId="1"
    entityDef={def}
    api={{
      [`useList${def.entityName}sQuery`]: () => ({ data: [{ id: 1, ...row }] }),
      [`useCreate${def.entityName}Mutation`]: mutation,
      [`useUpdate${def.entityName}Mutation`]: mutation,
      [`useDelete${def.entityName}Mutation`]: mutation,
    }} />)
}

describe('CrudPage table rows', () => {
  it.each([['Asset', assetsEntityDef], ['Video', videosEntityDef]] as const)('%s copies its address and says so', async (name, def) => {
    copyText.mockResolvedValue(true)
    renderTable(def, { name: 'Intro', url: 'https://cdn.example/1/intro.webm' })
    fireEvent.click(await screen.findByRole('button', { name: `Copy URL of ${name} 1` }))
    expect(await screen.findByText('URL copied to clipboard')).toBeInTheDocument()
    expect(copyText).toHaveBeenLastCalledWith('https://cdn.example/1/intro.webm')
  })

  it('makes a local path absolute, and reports a refused copy', async () => {
    copyText.mockResolvedValue(false)
    renderTable(assetsEntityDef, { name: 'Intro', url: '/media/1/a.png' })
    fireEvent.click(await screen.findByRole('button', { name: 'Copy URL of Asset 1' }))
    expect(await screen.findByText('Could not copy the URL')).toBeInTheDocument()
    expect(copyText).toHaveBeenLastCalledWith(`${window.location.origin}/media/1/a.png`)
  })

  it('a click anywhere on the row opens the record; Delete does not', async () => {
    renderTable(playersEntityDef, { nickname: 'Sunny', country: 'UA', photos: [] })
    expect(await screen.findByRole('link', { name: 'Sunny' })).toHaveAttribute('href', '/projects/1/data/players/1')
    push.mockClear()
    fireEvent.click(screen.getByRole('button', { name: 'Delete Player 1' }))
    expect(screen.getByText('Delete Player?')).toBeInTheDocument()
    expect(push).not.toHaveBeenCalled()
    fireEvent.click(screen.getByText('UA'))
    expect(push).toHaveBeenCalledExactlyOnceWith('/projects/1/data/players/1')
  })

  it('other entities have no Copy URL', async () => {
    renderTable(playersEntityDef, { nickname: 'Sunny', photos: [] })
    const grid = screen.getByRole('grid')
    expect(await within(grid).findByRole('link', { name: 'Sunny' })).toBeInTheDocument()
    expect(within(grid).queryByRole('button', { name: /copy url/i })).toBeNull()
  })
})
