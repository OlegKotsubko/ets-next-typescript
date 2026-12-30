import { describe, it, expect, vi, beforeEach } from 'vitest'
import { Suspense } from 'react'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'

const placed = {
  id: 5, model: 'general-text', category: 'general', template: 'Text', widgetName: 'My text', layer: 1, color: 1, data: { widget: {} },
}
let result: () => Promise<unknown>
const create = vi.fn((_a: unknown) => ({ unwrap: () => result() }))
const update = vi.fn((_a: unknown) => ({ unwrap: () => result() }))
const idle = { isLoading: false }
vi.mock('@/store/apis/rundownOverlaysApi', () => ({
  useListRundownOverlaysQuery: () => ({ data: [placed] }),
  useCreateRundownOverlayMutation: () => [create, idle],
  useUpdateRundownOverlayMutation: () => [update, idle],
  useDeleteRundownOverlayMutation: () => [vi.fn()],
  useReorderRundownOverlaysMutation: () => [vi.fn()],
}))
vi.mock('@/store/apis/projectsApi', () => ({ useGetProjectQuery: () => ({ data: { id: 1, overlayPacks: ['general'] } }) }))
vi.mock('@/store/apis/rundownsApi', () => ({ useGetRundownQuery: () => ({ data: { id: 2, name: 'R', image: null } }) }))
vi.mock('@/store/apis/videosApi', () => ({ useListVideosQuery: () => ({ data: [] }) }))
vi.mock('@/store/apis/assetsApi', () => ({ useListAssetsQuery: () => ({ data: [] }) }))
vi.mock('@/components/admin/overlays/RundownOverlayHeader', () => ({ RundownOverlayHeader: () => null }))

const { default: Page } = await import('@/app/(admin)/projects/[projectId]/rundowns/[rundownId]/page')
const button = (name: string) => screen.getByRole('button', { name })

describe('rundown editor: adding a template', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    result = async () => ({ id: 6 })
    await act(async () => {
      render(<Suspense>
        <Page params={Promise.resolve({ projectId: '1', rundownId: '2' })} />
      </Suspense>)
    })
    fireEvent.click(button('Intro'))
  })

  it('a click only opens the form; Cancel leaves the rundown as it was', () => {
    expect(screen.getByLabelText('Widget name')).toHaveValue('Intro')
    expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull()
    fireEvent.click(button('Cancel'))
    expect(screen.getByText('Select your template.')).toBeInTheDocument()
    expect(create).not.toHaveBeenCalled()
  })

  it('Save adds it once, with what was typed', async () => {
    fireEvent.change(screen.getByLabelText('Widget name'), { target: { value: 'Opening' } })
    fireEvent.click(button('Save'))
    await screen.findByText('Select your template.')
    expect(create).toHaveBeenCalledTimes(1)
    expect(create.mock.calls[0][0]).toMatchObject({
      projectId: '1', rundownId: '2', data: { model: 'general-intro', widgetName: 'Opening', layer: 1 },
    })
    expect(update).not.toHaveBeenCalled()
  })

  it('a failed Save keeps the form and says so', async () => {
    result = async () => { throw { data: { formErrors: [] } } }
    fireEvent.change(screen.getByLabelText('Widget name'), { target: { value: 'Opening' } })
    fireEvent.click(button('Save'))
    expect(await screen.findByText(/was not saved/)).toBeInTheDocument()
    await waitFor(() => expect(screen.getByLabelText('Widget name')).toHaveValue('Opening'))
  })
})
