// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
  followUser, getSnapshot, publish, resetBus, setBlocked, subscribe,
} from '@/lib/broadcast/bus'
import { playStinger } from '@/lib/broadcast/stinger'
import type { OverlayPayload } from '@/lib/broadcast/types'

// Every route that can change Air names the signed-in user, so a MIDI page
// following that user hears about it.
vi.mock('@/lib/auth', () => ({ auth: { api: { getSession: async () => ({ user: { id: 'anna', role: 'superadmin' } }) } } }))
const dbMock = { select: vi.fn(), update: vi.fn() }
vi.mock('@/db', () => ({ db: dbMock }))

const routes = {
  preview: await import('@/app/api/projects/[projectId]/rundowns/[id]/broadcast/preview/route'),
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

  const changing = [...cases.filter((c) => c.action !== 'off'), { name: 'preview' as const, body: { overlayId: 9 } }]
  it.each(changing)('$name sends nothing when its user is blocked halfway through', async ({ name, body }) => {
    publish('rd', 'air', { type: 'air', data: [live] })
    publish('rd', 'preview', { type: 'preview', data: [live] })
    const sent = vi.fn()
    subscribe('rd', 'air', sent)
    subscribe('rd', 'preview', sent)
    // The request is past its access check when the block lands.
    dbMock.select.mockReset()
      .mockReturnValueOnce({ from: () => ({ where: async () => { setBlocked('anna', true); return [rundown] } }) })
      .mockReturnValueOnce({ from: () => ({ where: () => Promise.resolve([overlay]) }) })
    const req = new Request('http://localhost/x', { method: 'POST', body: JSON.stringify(body) })
    await routes[name].POST(req, { params: Promise.resolve({ projectId: '3', id: '4' }) })
    expect(dbMock.select).toHaveBeenCalled()
    expect(sent).not.toHaveBeenCalled()
  })

  it('still takes titles off for a user who is blocked meanwhile: a superadmin blocking someone, for example', () => {
    const boss = { userId: 'boss', projectId: 3 }
    setBlocked('boss', true)
    for (const event of [{ type: 'hide' as const, data: { id: 9 } }, { type: 'hide_all' as const }]) {
      publish('rd', 'air', { type: 'air', data: [live] })
      publish('rd', 'air', event, boss)
      expect(getSnapshot('rd', 'air')).toEqual([])
    }
  })

  it('plays no stinger for a blocked user, and works again once they are unblocked', () => {
    const anna = { userId: 'anna', projectId: 3 }
    const sent = vi.fn()
    subscribe('rd', 'air', sent)
    setBlocked('anna', true)
    playStinger('rd', 'air', 'https://x/s.webm', anna)
    expect(sent).not.toHaveBeenCalled()
    setBlocked('anna', false)
    publish('rd', 'air', { type: 'air', data: [live] }, anna)
    expect(getSnapshot('rd', 'air')).toHaveLength(1)
  })
})
