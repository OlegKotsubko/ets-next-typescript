import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Rundown } from '@/lib/entities/rundowns'

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }))
const updateRundown = vi.fn((_args: unknown) => ({ unwrap: async () => ({}) }))
vi.mock('@/store/apis/rundownsApi', () => ({
  useUpdateRundownMutation: () => [updateRundown, { isLoading: false }],
  useDeleteRundownMutation: () => [vi.fn()],
}))

import { RundownOverlayHeader } from '@/components/admin/overlays/RundownOverlayHeader'

const rundown = (image: string | null): Rundown => ({
  id: 4, uuid: 'u', projectId: 3, userId: null, name: 'Show', image, createdAt: '', updatedAt: '',
})

async function openEdit() {
  await userEvent.setup().click(screen.getByRole('button', { name: 'Edit rundown' }))
}
function pickFile() {
  const input = document.querySelector('input[type="file"]') as HTMLInputElement
  Object.defineProperty(input, 'files', { value: [new File([new Uint8Array([1])], 'cover.png', { type: 'image/png' })] })
  fireEvent.change(input)
}

afterEach(() => {
  vi.unstubAllGlobals()
  updateRundown.mockClear()
})

describe('RundownOverlayHeader edit dialog', () => {
  it('uploads an image and saves it with the name', async () => {
    const url = 'https://cdn.example/3/cover.png'
    vi.stubGlobal('fetch', vi.fn(async () => ({
      ok: true, status: 201, json: async () => ({ url, name: 'cover.png', mimeType: 'image/png', sizeBytes: 1 }),
    } as unknown as Response)))
    render(<RundownOverlayHeader rundown={rundown(null)}
      projectId="3" />)
    await openEdit()
    pickFile()
    await waitFor(() => expect(screen.getByRole('img', { name: 'Rundown image' })).toHaveAttribute('src', url))
    await userEvent.setup().click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(updateRundown).toHaveBeenCalledWith({ projectId: '3', id: 4, data: { name: 'Show', image: url } }))
  })

  it('removing the image saves null', async () => {
    render(<RundownOverlayHeader rundown={rundown('https://cdn.example/3/old.png')}
      projectId="3" />)
    await openEdit()
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Remove' }))
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(updateRundown).toHaveBeenCalledWith({ projectId: '3', id: 4, data: { name: 'Show', image: null } }))
  })

  it('does not send the image when it was not touched', async () => {
    render(<RundownOverlayHeader rundown={rundown('https://cdn.example/3/old.png')}
      projectId="3" />)
    await openEdit()
    await userEvent.setup().click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(updateRundown).toHaveBeenCalledWith({ projectId: '3', id: 4, data: { name: 'Show' } }))
  })

  it('cannot be saved while uploading', async () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>(() => {})))
    render(<RundownOverlayHeader rundown={rundown(null)}
      projectId="3" />)
    await openEdit()
    pickFile()
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled())
  })

  it('Save is enabled again when the dialog is reopened after cancelling an upload', async () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>(() => {})))
    render(<RundownOverlayHeader rundown={rundown(null)}
      projectId="3" />)
    const user = userEvent.setup()
    await openEdit()
    pickFile()
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled())
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await user.click(screen.getByRole('button', { name: 'Edit rundown' }))
    expect(await screen.findByRole('button', { name: 'Save' })).toBeEnabled()
  })
})
