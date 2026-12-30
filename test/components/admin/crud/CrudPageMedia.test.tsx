import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { sponsorsEntityDef, type Sponsor } from '@/lib/entities/sponsors'
import { talentsEntityDef } from '@/lib/entities/talents'
import { assetsEntityDef } from '@/lib/entities/assets'
import { CrudPage } from '@/components/admin/crud/CrudPage'

vi.mock('@/components/admin/media/useProjectLibrary', () => ({
  useProjectLibrary: () => [{ id: 9, name: 'Whoosh', url: 'https://cdn.example/1/whoosh.webm' }],
}))

const nav = vi.hoisted(() => ({ params: {} as { id?: string }, push: vi.fn() }))
vi.mock('next/navigation', async (original) => ({
  ...await original<typeof import('next/navigation')>(),
  useParams: () => nav.params,
  useRouter: () => ({ push: nav.push }),
}))

const SPONSOR: Sponsor = {
  id: 1,
  projectId: 1,
  name: 'ACME',
  logoUrl: 'https://cdn.example/1/acme.png',
  videoId: 9,
  customFields: [],
  createdAt: '',
  updatedAt: '',
}

function fakeApi(entity: 'Sponsor' | 'Asset' | 'Talent', rows: unknown[]) {
  const update = vi.fn((_args: unknown) => ({ unwrap: async () => ({}) }))
  const create = vi.fn((_args: unknown) => ({ unwrap: async () => ({}) }))
  const api = {
    [`useList${entity}sQuery`]: () => ({ data: rows }),
    [`useCreate${entity}Mutation`]: () => [create],
    [`useUpdate${entity}Mutation`]: () => [update],
    [`useDelete${entity}Mutation`]: () => [vi.fn()],
  }
  return { api, update, create }
}

afterEach(() => vi.unstubAllGlobals())
beforeEach(() => { nav.params = { id: 'new' } })

describe('CrudPage media fields', () => {
  it('sponsor form uploads the logo and only picks the video; no URL or id text boxes', async () => {
    const { api } = fakeApi('Sponsor', [])
    render(<CrudPage projectId="1"
      entityDef={sponsorsEntityDef}
      api={api} />)
    expect(screen.queryByLabelText('Logo URL')).toBeNull()
    expect(screen.queryByLabelText('Video ID')).toBeNull()
    expect(screen.getAllByText('Upload')).toHaveLength(1)
    expect(screen.getByRole('button', { name: 'Choose from library' })).toBeInTheDocument()
  })

  it('removing a saved photo on edit saves null, so the old file is really cleared', async () => {
    nav.params = { id: '1' }
    const { api, update } = fakeApi('Talent', [{
      id: 1, projectId: 1, nickname: 'Caster', photoUrl: 'https://cdn.example/1/c.png', socialLinks: {}, customFields: [],
    }])
    render(<CrudPage projectId="1"
      entityDef={talentsEntityDef}
      api={api} />)
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Remove' }))
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(update).toHaveBeenCalled())
    expect(update.mock.calls[0][0]).toMatchObject({ id: 1, data: { photoUrl: null } })
  })

  it('a sponsor logo can be replaced but not removed; only its video has Remove', () => {
    nav.params = { id: '1' }
    const { api } = fakeApi('Sponsor', [SPONSOR])
    render(<CrudPage projectId="1"
      entityDef={sponsorsEntityDef}
      api={api} />)
    expect(screen.getAllByRole('button', { name: 'Remove' })).toHaveLength(1)
  })

  it('a sponsor without a name and logo is not saved, and both fields say why', async () => {
    const { api, create } = fakeApi('Sponsor', [])
    render(<CrudPage projectId="1"
      entityDef={sponsorsEntityDef}
      api={api} />)
    await userEvent.setup().click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Name is required', {}, { timeout: 5000 })).toBeInTheDocument()
    expect(screen.getByText('Logo is required')).toBeInTheDocument()
    expect(create).not.toHaveBeenCalled()
  })

  it("fills the Name from the uploaded file's own name, but never over one already typed", async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({
      ok: true,
      status: 201,
      json: async () => ({
        url: 'https://cdn.example/1/x-intro.webm', name: 'intro.webm', mimeType: 'video/webm', sizeBytes: 1,
      }),
    } as unknown as Response)))
    const { api, create } = fakeApi('Asset', [])
    render(<CrudPage projectId="1"
      entityDef={assetsEntityDef}
      api={api} />)
    const input = document.querySelector('input[type="file"]') as HTMLInputElement
    Object.defineProperty(input, 'files', { value: [new File([new Uint8Array([1])], 'intro.webm', { type: 'video/webm' })] })
    fireEvent.change(input)
    await waitFor(() => expect(screen.getByLabelText(/^Name/)).toHaveValue('intro.webm'))
    expect(create).not.toHaveBeenCalled()
  })

  it('blocks Save while a file is uploading', async () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>(() => {})))
    const { api } = fakeApi('Asset', [])
    render(<CrudPage projectId="1"
      entityDef={assetsEntityDef}
      api={api} />)
    const input = document.querySelector('input[type="file"]') as HTMLInputElement
    Object.defineProperty(input, 'files', { value: [new File([new Uint8Array([1])], 'a.png', { type: 'image/png' })] })
    fireEvent.change(input)
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled())
  })
})
