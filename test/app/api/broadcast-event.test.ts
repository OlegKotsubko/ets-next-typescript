// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { getSnapshot, publish, resetBus } from '@/lib/broadcast/bus'
import type { OverlayPayload } from '@/lib/broadcast/types'

const getSessionMock = vi.fn()
vi.mock('@/lib/auth', () => ({ auth: { api: { getSession: (...a: unknown[]) => getSessionMock(...a) } } }))
const dbMock = { select: vi.fn() }
vi.mock('@/db', () => ({ db: dbMock }))

const event = await import('@/app/api/projects/[projectId]/rundowns/[id]/broadcast/event/route')
const P = (o: Record<string, string>) => ({ params: Promise.resolve<any>(o) })
const body = (o: unknown) => new Request('http://localhost/x', { method: 'POST', body: JSON.stringify(o) })

function mockLookups(rundown: unknown, overlay: unknown) {
  dbMock.select
    .mockReturnValueOnce({ from: () => ({ where: () => Promise.resolve([rundown]) }) })
    .mockReturnValueOnce({ from: () => ({ where: () => Promise.resolve([overlay]) }) })
}
const overlayRow = {
  id: 9, model: 'general-opening-timer', category: 'general', template: 'OpeningTimer', layer: 2,
  displayFilter: null, isFullscreen: false, data: { widget: { minutes: 5 } },
}
// Put the overlay live on a channel so the event has something to stamp.
function stage(channel: 'preview' | 'air') {
  publish('rd-uuid', channel, { type: channel, data: [overlayRow as OverlayPayload] })
}
const commandOn = (channel: 'preview' | 'air') => getSnapshot('rd-uuid', channel)[0]?.data.command

describe('broadcast event (thread-widget action) route', () => {
  beforeEach(() => { vi.clearAllMocks(); resetBus(); getSessionMock.mockResolvedValue({ user: { id: 'u1', role: 'superadmin' } }) })

  it('publishes an air press onto air only — the staged copy keeps its own clock', async () => {
    stage('preview')
    stage('air')
    mockLookups({ id: 4, uuid: 'rd-uuid' }, overlayRow)
    const res = await event.POST(body({ overlayId: 9, action: 'start', channel: 'air' }), P({ projectId: '3', id: '4' }))
    expect(res.status).toBe(200)
    expect(commandOn('air')).toMatchObject({ action: 'start' })
    expect(commandOn('preview')).toBeUndefined()
  })

  it('publishes a preview press onto preview only', async () => {
    stage('preview')
    stage('air')
    mockLookups({ id: 4, uuid: 'rd-uuid' }, overlayRow)
    await event.POST(body({ overlayId: 9, action: 'start', channel: 'preview' }), P({ projectId: '3', id: '4' }))
    expect(commandOn('preview')).toMatchObject({ action: 'start' })
    expect(commandOn('air')).toBeUndefined()
  })

  it('rejects a missing or unknown channel', async () => {
    stage('air')
    // No db lookups queued: the channel is checked before the db is touched.
    const res = await event.POST(body({ overlayId: 9, action: 'start' }), P({ projectId: '3', id: '4' }))
    expect(res.status).toBe(400)
    expect(commandOn('air')).toBeUndefined()
  })

  it('stamps the publish time so a repeated action re-fires', async () => {
    stage('air')
    mockLookups({ id: 4, uuid: 'rd-uuid' }, overlayRow)
    await event.POST(body({ overlayId: 9, action: 'start', channel: 'air' }), P({ projectId: '3', id: '4' }))
    expect(commandOn('air')!.at).toBeGreaterThan(0)
  })

  it('rejects an action the overlay does not declare', async () => {
    stage('air')
    mockLookups({ id: 4, uuid: 'rd-uuid' }, overlayRow)
    const res = await event.POST(body({ overlayId: 9, action: 'explode', channel: 'air' }), P({ projectId: '3', id: '4' }))
    expect(res.status).toBe(400)
    expect(commandOn('air')).toBeUndefined()
  })

  it('rejects next on a Text title, which has no buttons', async () => {
    mockLookups({ id: 4, uuid: 'rd-uuid' }, { ...overlayRow, model: 'general-text' })
    const res = await event.POST(body({ overlayId: 9, action: 'next', channel: 'air' }), P({ projectId: '3', id: '4' }))
    expect(res.status).toBe(400)
  })

  it('rejects the universal actions (air/update are not thread-widget commands)', async () => {
    stage('air')
    mockLookups({ id: 4, uuid: 'rd-uuid' }, overlayRow)
    const res = await event.POST(body({ overlayId: 9, action: 'air', channel: 'air' }), P({ projectId: '3', id: '4' }))
    expect(res.status).toBe(400)
  })

  it('404s when the rundown is missing', async () => {
    dbMock.select.mockReturnValueOnce({ from: () => ({ where: () => Promise.resolve([undefined]) }) })
    const res = await event.POST(body({ overlayId: 9, action: 'start', channel: 'air' }), P({ projectId: '3', id: '4' }))
    expect(res.status).toBe(404)
  })

  it('404s when the overlay is missing', async () => {
    mockLookups({ id: 4, uuid: 'rd-uuid' }, undefined)
    const res = await event.POST(body({ overlayId: 9, action: 'start', channel: 'air' }), P({ projectId: '3', id: '4' }))
    expect(res.status).toBe(404)
  })

  it('401s without a session', async () => {
    getSessionMock.mockResolvedValue(null)
    const res = await event.POST(body({ overlayId: 9, action: 'start', channel: 'air' }), P({ projectId: '3', id: '4' }))
    expect(res.status).toBe(401)
  })
})
