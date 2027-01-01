// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { getSnapshot, publish, resetBus } from '@/lib/broadcast/bus'
import type { OverlayPayload } from '@/lib/broadcast/types'

const getSessionMock = vi.fn()
vi.mock('@/lib/auth', () => ({ auth: { api: { getSession: (...a: unknown[]) => getSessionMock(...a) } } }))
const dbMock = { select: vi.fn() }
vi.mock('@/db', () => ({ db: dbMock }))

const airAll = await import('@/app/api/projects/[projectId]/rundowns/[id]/broadcast/air_all/route')
const P = { params: Promise.resolve<any>({ projectId: '3', id: '4' }) }
const press = () => airAll.POST(new Request('http://localhost/x', { method: 'POST', body: '{}' }), P)

const title = (id: number, isFullscreen: boolean): OverlayPayload => ({
  id, model: 'general-text', category: null, template: null, layer: id, displayFilter: null,
  isFullscreen, data: { widget: {} },
})
const onAir = (...set: OverlayPayload[]) => publish('rd', 'air', { type: 'air', data: set })
const staged = (...set: OverlayPayload[]) => publish('rd', 'preview', { type: 'preview', data: set })
const airIds = () => getSnapshot('rd', 'air').map((o) => o.id)

// AIR takes the staged preview set to air. A fullscreen title in that set
// replaces air; a set with no fullscreen title is added on top of air.
describe('AIR (air_all) take rule', () => {
  beforeEach(() => {
    vi.clearAllMocks(); resetBus()
    getSessionMock.mockResolvedValue({ user: { id: 'u1', role: 'superadmin' } })
    dbMock.select.mockReturnValue({ from: () => ({ where: () => Promise.resolve([{ id: 4, uuid: 'rd' }]) }) })
  })

  it('a fullscreen title on preview replaces the fullscreen title on air', async () => {
    onAir(title(1, true))
    staged(title(2, true))
    expect((await press()).status).toBe(200)
    expect(airIds()).toEqual([2])
  })
  it('a non-fullscreen title on preview joins the fullscreen title already on air', async () => {
    onAir(title(1, true))
    staged(title(2, false))
    await press()
    expect(airIds()).toEqual([1, 2])
  })
  it('a fullscreen title on preview clears non-fullscreen titles from air', async () => {
    onAir(title(1, false), title(3, false))
    staged(title(2, true))
    await press()
    expect(airIds()).toEqual([2])
  })
  it('non-fullscreen titles add to air, and one already on air is updated, not doubled', async () => {
    onAir(title(1, false), { ...title(2, false), data: { widget: { text: 'old' } } })
    staged({ ...title(2, false), data: { widget: { text: 'new' } } }, title(3, false))
    await press()
    expect(airIds()).toEqual([1, 2, 3])
    expect(getSnapshot('rd', 'air').find((o) => o.id === 2)?.data.widget).toEqual({ text: 'new' })
  })
  it('a timer started on preview goes to air stopped', async () => {
    staged(title(1, false))
    publish('rd', 'preview', { type: 'event', data: { id: 1, action: 'start', at: 5 } })
    await press()
    expect(getSnapshot('rd', 'air')[0].data.command).toBeUndefined()
    expect(getSnapshot('rd', 'preview')[0].data.command).toEqual({ action: 'start', at: 5 })
  })
  it('a timer already on air keeps its own last button when it is taken again', async () => {
    for (const isFullscreen of [false, true]) {
      resetBus()
      onAir(title(1, isFullscreen))
      staged(title(1, isFullscreen))
      publish('rd', 'air', { type: 'event', data: { id: 1, action: 'start', at: 5 } })
      publish('rd', 'preview', { type: 'event', data: { id: 1, action: 'reset', at: 9 } })
      await press()
      expect(getSnapshot('rd', 'air')[0].data.command).toEqual({ action: 'start', at: 5 })
    }
  })
  it('an empty preview leaves air as it is', async () => {
    onAir(title(1, true))
    await press()
    expect(airIds()).toEqual([1])
  })
})
