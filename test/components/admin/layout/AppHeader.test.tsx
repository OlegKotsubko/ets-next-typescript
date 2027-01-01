import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RolesProvider } from '@/components/admin/access/RolesContext'
import { AppHeader } from '@/components/admin/layout/AppHeader'
import type { Role } from '@/lib/access/roles'

let params: Record<string, string> = {}
let pathname = '/x'
let image: string | null = null
vi.mock('next/navigation', () => ({
  useParams: () => params,
  usePathname: () => pathname,
}))
vi.mock('@/lib/auth-client', () => ({ signOut: vi.fn() }))
vi.mock('@/store/apis/usersApi', () => ({ useChangeMyPasswordMutation: () => [vi.fn()] }))
// The queries answer with data even when a route has no such param (a stale cache
// entry): the header must still show nothing for it.
vi.mock('@/store/apis/projectsApi', () => ({
  useGetProjectQuery: () => ({ data: { id: 1, title: 'Cached Tournament', overlayPacks: [] } }),
}))
vi.mock('@/store/apis/rundownsApi', () => ({
  useGetRundownQuery: () => ({ data: { id: 4, name: 'Cached Rundown', image } }),
}))

const open = (...roles: Role[]) => render(
  <RolesProvider roles={roles.length ? roles : ['superadmin']}>
    <AppHeader userLabel="me@x.com" />
  </RolesProvider>,
)

describe('AppHeader', () => {
  beforeEach(() => { params = {}; pathname = '/x' })

  it('shows neither tournament nor rundown on the tournament listing', () => {
    open()
    expect(screen.queryByText('Cached Tournament')).toBeNull()
    expect(screen.queryByText('Cached Rundown')).toBeNull()
  })

  it('shows the tournament but not a rundown on /data or the rundown listing', () => {
    params = { projectId: '1' }
    open()
    expect(screen.getByText('Cached Tournament')).toBeInTheDocument()
    expect(screen.queryByText('Cached Rundown')).toBeNull()
  })

  it('shows no rundown on the rundown\'s own page, where the link would lead nowhere new', () => {
    params = { projectId: '1', rundownId: '4' }
    pathname = '/projects/1/rundowns/4'
    open()
    expect(screen.getByText('Cached Tournament')).toBeInTheDocument()
    expect(screen.queryByText('Cached Rundown')).toBeNull()
  })

  it('shows both on the controller, linking back to the rundown', () => {
    params = { projectId: '1', rundownId: '4' }
    pathname = '/projects/1/rundowns/4/controller'
    open()
    expect(screen.getByText('Cached Tournament')).toBeInTheDocument()
    expect(screen.getByText('Cached Rundown').closest('a')).toHaveAttribute('href', '/projects/1/rundowns/4')
  })

  it('shows the rundown\'s own picture, or the icon when it has none', () => {
    params = { projectId: '1', rundownId: '4' }
    image = '/media/1/cover.png'
    const { unmount } = open()
    expect(screen.getByTestId('rundown-image')).toHaveAttribute('src', '/media/1/cover.png')
    unmount()
    image = null
    open()
    expect(screen.queryByTestId('rundown-image')).toBeNull()
    expect(screen.getByTestId('ImageIcon')).toBeInTheDocument()
  })

  it('opens MIDI from its tab, and marks it there', () => {
    params = { projectId: '1' }
    pathname = '/projects/1/midi'
    open()
    const tab = screen.getByRole('tab', { name: 'MIDI' })
    expect(tab).toHaveAttribute('href', '/projects/1/midi')
    expect(tab).toHaveAttribute('aria-selected', 'true')
  })

  it('has the File Management button', () => {
    open()
    expect(screen.getByRole('button', { name: 'File Management' })).toBeInTheDocument()
  })

  it('shows every area, disabling those outside the user\'s roles', async () => {
    params = { projectId: '1' }
    const tabs = () => screen.getAllByRole('tab')
      .map((t) => `${t.textContent}${t.getAttribute('aria-disabled') === 'true' ? ' off' : ''}`)
    const files = () => screen.queryByRole('button', { name: 'File Management' })
    const midi = open('midi')
    expect(tabs()).toEqual(['Data off', 'Overlays off', 'MIDI'])
    expect(files()).toBeNull()
    midi.unmount()
    open('title', 'data')
    expect(tabs()).toEqual(['Data', 'Overlays', 'MIDI off'])
    expect(files()).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Account menu' }))
    expect(screen.getAllByRole('menuitem').slice(1).map((i) => i.textContent)).toEqual(['Log out'])
  })

  it('offers users and passwords to a superadmin', async () => {
    open('superadmin')
    await userEvent.click(screen.getByRole('button', { name: 'Account menu' }))
    expect(screen.getByRole('menuitem', { name: 'Users' })).toHaveAttribute('href', '/users')
    expect(screen.getByRole('menuitem', { name: 'Change password' })).toBeInTheDocument()
  })
})
