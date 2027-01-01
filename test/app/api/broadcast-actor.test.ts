// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { followUser, publish, resetBus } from '@/lib/broadcast/bus'
import type { OverlayPayload } from '@/lib/broadcast/types'

// Every route that can change Air names the signed-in user, so a MIDI page
// following that user hears about it.
vi.mock('@/lib/auth', () => ({ auth: { api: { getSession: async () => ({ user: { id: 'anna', role: 'superadmin' } }) } } }))
const dbMock = { select: vi.fn(), update: vi.fn() }
vi.mock('@/db', () => ({ db: dbMock }))

const routes = {
  air: await import('@/app/api/projects/[projectId]/rundowns/[id]/broadcast/air/route'),
  air_all: await import('@/app/api/projects/[projectId]/rundowns/[id]/broadcast/air_all/route'),
  hide: await import('@/app/api/projects/[projectId]/rundowns/[id]/broadcast/hide/route'),
  hide_all: await import('@/app/api/projects/[projectId]/rundowns/[id]/broadcast/hide_all/route'),
  event: await import('@/app/api/projects/[projectId]/rundowns/[id]/broadcast/event/route'),
  live_update: await import('@/app/api/projects/[projectId]/rundowns/[id]/broadcast/live_update/route'),
}

const rundown = { id: 4, uuid: 'rd', projectId: 3 }
const overlay = {
  id: 9, rundownId: 4, projectId: 3, model: 'general-opening-timer', category: 'general', template: 'OpeningTimer',
  layer: 2, displayFilter: null, isFullscreen: false, data: { widget: {} },
}
const live = overlay as unknown as OverlayPayload

const cases: { name: keyof typeof routes; onAir?: boolean; staged?: boolean; body: object; action: string }[] = [
  { name: 'air', body: { overlayId: 9 }, action: 'on' },
  { name: 'air_all', staged: true, body: {}, action: 'on' },
  { name: 'hide', onAir: true, body: { overlayId: 9, channel: 'air' }, action: 'off' },
  { name: 'hide_all', onAir: true, body: { channel: 'air' }, action: 'off' },
  { name: 'event', onAir: true, body: { overlayId: 9, action: 'start', channel: 'air' }, action: 'start' },
  { name: 'live_update', onAir: true, body: { overlayId: 9, widget: { text: 'Soon' } }, action: 'update' },
]

describe('broadcast routes: who changed air', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    resetBus()
    dbMock.select
      .mockReturnValueOnce({ from: () => ({ where: () => Promise.resolve([rundown]) }) })
      .mockReturnValueOnce({ from: () => ({ where: () => Promise.resolve([overlay]) }) })
    dbMock.update.mockReturnValue({ set: () => ({ where: () => Promise.resolve() }) })
  })

  it.each(cases)('$name reports $action to those following the user', async ({ name, onAir, staged, body, action }) => {
    if (onAir) publish('rd', 'air', { type: 'air', data: [live] })
    if (staged) publish('rd', 'preview', { type: 'preview', data: [live] })
    const seen = vi.fn()
    followUser({ userId: 'anna', projectId: 3 }, seen)
    const req = new Request('http://localhost/x', { method: 'POST', body: JSON.stringify(body) })
    const res = await routes[name].POST(req, { params: Promise.resolve({ projectId: '3', id: '4' }) })
    expect(res.status).toBe(200)
    expect(seen.mock.calls).toEqual([[[{ overlayId: 9, action }]]])
  })
})
