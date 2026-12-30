import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { AppHeader } from '@/components/admin/layout/AppHeader'

let params: Record<string, string> = {}
let image: string | null = null
vi.mock('next/navigation', () => ({
  useParams: () => params,
  usePathname: () => '/x',
  useRouter: () => ({ push: vi.fn() }),
}))
vi.mock('@/lib/auth-client', () => ({ signOut: vi.fn() }))
// The queries answer with data even when a route has no such param (a stale cache
// entry): the header must still show nothing for it.
vi.mock('@/store/apis/projectsApi', () => ({
  useGetProjectQuery: () => ({ data: { id: 1, title: 'Cached Tournament', overlayPacks: [] } }),
}))
vi.mock('@/store/apis/rundownsApi', () => ({
  useGetRundownQuery: () => ({ data: { id: 4, name: 'Cached Rundown', image } }),
}))

describe('AppHeader', () => {
  beforeEach(() => { params = {} })

  it('shows neither tournament nor rundown on the tournament listing', () => {
    render(<AppHeader userLabel="me@x.com" />)
    expect(screen.queryByText('Cached Tournament')).toBeNull()
    expect(screen.queryByText('Cached Rundown')).toBeNull()
  })

  it('shows the tournament but not a rundown on /data or the rundown listing', () => {
    params = { projectId: '1' }
    render(<AppHeader userLabel="me@x.com" />)
    expect(screen.getByText('Cached Tournament')).toBeInTheDocument()
    expect(screen.queryByText('Cached Rundown')).toBeNull()
  })

  it('shows both inside a rundown', () => {
    params = { projectId: '1', rundownId: '4' }
    render(<AppHeader userLabel="me@x.com" />)
    expect(screen.getByText('Cached Tournament')).toBeInTheDocument()
    expect(screen.getByText('Cached Rundown')).toBeInTheDocument()
  })

  it('shows the rundown\'s own picture, or the icon when it has none', () => {
    params = { projectId: '1', rundownId: '4' }
    image = '/media/1/cover.png'
    const { unmount } = render(<AppHeader userLabel="me@x.com" />)
    expect(screen.getByTestId('rundown-image')).toHaveAttribute('src', '/media/1/cover.png')
    unmount()
    image = null
    render(<AppHeader userLabel="me@x.com" />)
    expect(screen.queryByTestId('rundown-image')).toBeNull()
    expect(screen.getByTestId('ImageIcon')).toBeInTheDocument()
  })

  it('has the File Management button', () => {
    render(<AppHeader userLabel="me@x.com" />)
    expect(screen.getByRole('button', { name: 'File Management' })).toBeInTheDocument()
  })
})
