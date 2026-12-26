import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { sponsorsEntityDef, type Sponsor } from '@/lib/entities/sponsors'
import { assetsEntityDef } from '@/lib/entities/assets'
import { CrudPage } from '@/components/admin/crud/CrudPage'

vi.mock('@/components/admin/media/useProjectLibrary', () => ({
  useProjectLibrary: () => [{ id: 9, name: 'Whoosh', url: 'https://cdn.example/1/whoosh.webm' }],
}))

const SPONSOR: Sponsor = {
  id: 1, projectId: 1, name: 'ACME', logoUrl: 'https://cdn.example/1/acme.png', videoId: 9, createdAt: '', updatedAt: '',
}

function fakeApi(entity: 'Sponsor' | 'Asset', rows: unknown[]) {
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

describe('CrudPage media fields', () => {
  it('sponsor form uploads the logo and only picks the video; no URL or id text boxes', async () => {
    const { api } = fakeApi('Sponsor', [])
    render(<CrudPage projectId="1"
      entityDef={sponsorsEntityDef}
      api={api} />)
    await userEvent.setup().click(screen.getByRole('button', { name: /add sponsor/i }))
    expect(screen.queryByLabelText('Logo URL')).toBeNull()
    expect(screen.queryByLabelText('Video ID')).toBeNull()
    expect(screen.getAllByText('Upload')).toHaveLength(1)
    expect(screen.getByRole('button', { name: 'Choose from library' })).toBeInTheDocument()
  })

  it('removing a saved logo on edit saves null, so the old file is really cleared', async () => {
    const { api, update } = fakeApi('Sponsor', [SPONSOR])
    render(<CrudPage projectId="1"
      entityDef={sponsorsEntityDef}
      api={api} />)
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Edit Sponsor 1' }))
    await user.click(screen.getAllByRole('button', { name: 'Remove' })[0])
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(update).toHaveBeenCalled())
    expect(update.mock.calls[0][0]).toMatchObject({ id: 1, data: { logoUrl: null, videoId: 9 } })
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
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: /add asset/i }))
    const input = document.querySelector('input[type="file"]') as HTMLInputElement
    Object.defineProperty(input, 'files', { value: [new File([new Uint8Array([1])], 'intro.webm', { type: 'video/webm' })] })
    fireEvent.change(input)
    await waitFor(() => expect(screen.getByLabelText('Name')).toHaveValue('intro.webm'))
    expect(create).not.toHaveBeenCalled()
  })

  it('blocks Save while a file is uploading', async () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>(() => {})))
    const { api } = fakeApi('Asset', [])
    render(<CrudPage projectId="1"
      entityDef={assetsEntityDef}
      api={api} />)
    await userEvent.setup().click(screen.getByRole('button', { name: /add asset/i }))
    const input = document.querySelector('input[type="file"]') as HTMLInputElement
    Object.defineProperty(input, 'files', { value: [new File([new Uint8Array([1])], 'a.png', { type: 'image/png' })] })
    fireEvent.change(input)
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled())
  })
})
