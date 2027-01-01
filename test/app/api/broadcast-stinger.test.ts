// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { getSnapshot, publish, resetBus, subscribe } from '@/lib/broadcast/bus'
import type { BroadcastEvent, OverlayPayload } from '@/lib/broadcast/types'

const getSessionMock = vi.fn()
vi.mock('@/lib/auth', () => ({ auth: { api: { getSession: (...a: unknown[]) => getSessionMock(...a) } } }))
const setMock = vi.fn(() => ({ where: () => Promise.resolve() }))
const dbMock = { select: vi.fn(), update: vi.fn(() => ({ set: setMock })) }
vi.mock('@/db', () => ({ db: dbMock }))

const preview = await import('@/app/api/projects/[projectId]/rundowns/[id]/broadcast/preview/route')
const air = await import('@/app/api/projects/[projectId]/rundowns/[id]/broadcast/air/route')
const airAll = await import('@/app/api/projects/[projectId]/rundowns/[id]/broadcast/air_all/route')
const P = { params: Promise.resolve<any>({ projectId: '3', id: '4' }) }
const body = (o: unknown) => new Request('http://localhost/x', { method: 'POST', body: JSON.stringify(o) })

function mockLookups(...rows: unknown[]) {
  for (const row of rows) dbMock.select.mockReturnValueOnce({ from: () => ({ where: () => Promise.resolve([row]) }) })
}
const RUNDOWN = { id: 4, uuid: 'rd' }
const row = {
  id: 9, model: 'general-intro', category: 'general', template: 'Intro', layer: 2,
  displayFilter: null, isFullscreen: true, data: { widget: { heading: 'Hi' } },
  inMixer: '/m/in.webm', outMixer: '/m/out.webm', innerMixer: null,
  inTransitionCutPoint: null, outTransitionCutPoint: null,
  backgroundVideo: null, backgroundImage: '/m/bg.png',
}
const STINGER = '/m/stinger.webm'
const payload = (id: number, extra: Partial<OverlayPayload> = {}): OverlayPayload => ({
  id, model: 'general-text', category: null, template: null, layer: id, displayFilter: null,
  isFullscreen: false, data: { widget: {} }, ...extra,
})

function record(channel: 'preview' | 'air') {
  const events: BroadcastEvent[] = []
  subscribe('rd', channel, (e) => events.push(e))
  return events
}

describe('global stinger on takes', () => {
  beforeEach(() => { vi.clearAllMocks(); resetBus(); getSessionMock.mockResolvedValue({ user: { id: 'u1', role: 'superadmin' } }) })

  it('preview of a fullscreen template with a stinger publishes play_mixer first, then the set without its own mixers', async () => {
    const events = record('preview')
    mockLookups(RUNDOWN, row)
    await preview.POST(body({ overlayId: 9, stinger: STINGER }), P)
    expect(events.map((e) => e.type)).toEqual(['play_mixer', 'preview'])
    expect(events[0]).toEqual({ type: 'play_mixer', data: { mixer: STINGER } })
    const [staged] = getSnapshot('rd', 'preview')
    expect(staged.inMixer).toBeNull()
    expect(staged.outMixer).toBeNull()
  })

  it('preview of a non-fullscreen template ignores the stinger and keeps its own mixers', async () => {
    const events = record('preview')
    mockLookups(RUNDOWN, { ...row, isFullscreen: false })
    await preview.POST(body({ overlayId: 9, stinger: STINGER }), P)
    expect(events.map((e) => e.type)).toEqual(['preview'])
    expect(getSnapshot('rd', 'preview')[0].inMixer).toBe('/m/in.webm')
  })

  it('preview without a stinger is unchanged', async () => {
    const events = record('preview')
    mockLookups(RUNDOWN, row)
    await preview.POST(body({ overlayId: 9 }), P)
    expect(events.map((e) => e.type)).toEqual(['preview'])
  })

  it('preview with edited widget values keeps the template background', async () => {
    mockLookups(RUNDOWN, row)
    await preview.POST(body({ overlayId: 9, widget: { heading: 'Edited' } }), P)
    const { data } = getSnapshot('rd', 'preview')[0]
    expect(data.widget.heading).toBe('Edited')
    expect(data.background).toEqual({ video: null, image: '/m/bg.png' })
  })

  it('air of a fullscreen template with a stinger publishes play_mixer to air first', async () => {
    const events = record('air')
    mockLookups(RUNDOWN, row)
    await air.POST(body({ overlayId: 9, stinger: STINGER }), P)
    expect(events.map((e) => e.type)).toEqual(['play_mixer', 'air'])
    expect(getSnapshot('rd', 'air')[0].inMixer).toBeNull()
  })

  it('AIR-all plays the stinger when any staged template is fullscreen', async () => {
    const staged: OverlayPayload[] = [
      payload(1, { inMixer: '/m/a.webm' }),
      payload(2, { isFullscreen: true, outMixer: '/m/b.webm' }),
    ]
    publish('rd', 'preview', { type: 'preview', data: staged })
    const events = record('air')
    mockLookups(RUNDOWN)
    await airAll.POST(body({ stinger: STINGER }), P)
    expect(events.map((e) => e.type)).toEqual(['play_mixer', 'air'])
    expect(getSnapshot('rd', 'air').map((o) => [o.inMixer, o.outMixer])).toEqual([[null, null], [null, null]])
    // the staged preview set itself is not rewritten
    expect(getSnapshot('rd', 'preview')[0].inMixer).toBe('/m/a.webm')
  })

  it('AIR-all with no fullscreen template ignores the stinger', async () => {
    publish('rd', 'preview', { type: 'preview', data: [payload(1)] })
    const events = record('air')
    mockLookups(RUNDOWN)
    await airAll.POST(body({ stinger: STINGER }), P)
    expect(events.map((e) => e.type)).toEqual(['air'])
  })

  it('rejects a non-string stinger', async () => {
    mockLookups(RUNDOWN, row)
    const res = await preview.POST(body({ overlayId: 9, stinger: 42 }), P)
    expect(res.status).toBe(400)
  })
})
