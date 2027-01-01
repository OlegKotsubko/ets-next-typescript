// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { getSnapshot, resetBus } from '@/lib/broadcast/bus'

const getSessionMock = vi.fn()
vi.mock('@/lib/auth', () => ({ auth: { api: { getSession: (...a: unknown[]) => getSessionMock(...a) } } }))
const setMock = vi.fn(() => ({ where: () => Promise.resolve() }))
const dbMock = { select: vi.fn(), update: vi.fn(() => ({ set: setMock })) }
vi.mock('@/db', () => ({ db: dbMock }))

const preview = await import('@/app/api/projects/[projectId]/rundowns/[id]/broadcast/preview/route')
const air = await import('@/app/api/projects/[projectId]/rundowns/[id]/broadcast/air/route')
const P = (o: Record<string, string>) => ({ params: Promise.resolve<any>(o) })
const body = (o: unknown) => new Request('http://localhost/x', { method: 'POST', body: JSON.stringify(o) })

// db.select() is called twice per handler: rundown lookup then overlay lookup.
function mockLookups(rundown: unknown, overlay: unknown) {
  dbMock.select
    .mockReturnValueOnce({ from: () => ({ where: () => Promise.resolve([rundown]) }) })
    .mockReturnValueOnce({ from: () => ({ where: () => Promise.resolve([overlay]) }) })
}
const overlayRow = {
  id: 9, model: 'general-text', category: 'general', template: 'Text', layer: 2,
  displayFilter: null, isFullscreen: false, data: { widget: { text: 'hi' } },
}

describe('preview/air publisher routes', () => {
  beforeEach(() => { vi.clearAllMocks(); dbMock.select.mockReset(); resetBus()
    getSessionMock.mockResolvedValue({ user: { id: 'u1', role: 'superadmin' } }) })

  it('preview publishes the overlay onto the rundown preview snapshot', async () => {
    mockLookups({ id: 4, uuid: 'rd-uuid' }, overlayRow)
    const res = await preview.POST(body({ overlayId: 9 }), P({ projectId: '3', id: '4' }))
    expect(res.status).toBe(200)
    expect(getSnapshot('rd-uuid', 'preview').map((o) => o.id)).toEqual([9])
  })
  it('air with a full-screen overlay clears the air set first', async () => {
    mockLookups({ id: 4, uuid: 'rd-uuid' }, { ...overlayRow, isFullscreen: true })
    const res = await air.POST(body({ overlayId: 9 }), P({ projectId: '3', id: '4' }))
    expect(res.status).toBe(200)
    expect(getSnapshot('rd-uuid', 'air').map((o) => o.id)).toEqual([9])
  })
  it('air 404 when the rundown is missing', async () => {
    // The handler returns after the rundown lookup, so queue only that one —
    // a dangling second mockReturnValueOnce would bleed into the next test.
    dbMock.select.mockReturnValueOnce({ from: () => ({ where: () => Promise.resolve([undefined]) }) })
    const res = await air.POST(body({ overlayId: 9 }), P({ projectId: '3', id: '4' }))
    expect(res.status).toBe(404)
  })
  it('preview with an edited widget persists it to the overlay row (survives re-show)', async () => {
    mockLookups({ id: 4, uuid: 'rd-uuid' }, overlayRow)
    const res = await preview.POST(body({ overlayId: 9, widget: { text: 'Home' } }), P({ projectId: '3', id: '4' }))
    expect(res.status).toBe(200)
    // staged with the edit …
    expect(getSnapshot('rd-uuid', 'preview')[0].data.widget).toEqual({ text: 'Home' })
    // … and written back to the row so a later re-stage re-reads it
    expect(dbMock.update).toHaveBeenCalled()
    expect(setMock).toHaveBeenCalledWith(expect.objectContaining({ data: { widget: { text: 'Home' } } }))
  })

  it('a timer with sponsors is staged with their names and logos under data.sponsors', async () => {
    mockLookups({ id: 4, uuid: 'rd-uuid' }, {
      ...overlayRow, model: 'general-opening-timer-sponsors', data: { widget: { sponsors: [2, 1] } },
    })
    dbMock.select.mockReturnValueOnce({ from: () => ({ where: () => Promise.resolve([
      { id: 1, name: 'Acme', logo: '/a.png' }, { id: 2, name: 'Globex', logo: '/g.png' },
    ]) }) })
    const res = await preview.POST(body({ overlayId: 9 }), P({ projectId: '3', id: '4' }))
    expect(res.status).toBe(200)
    expect(getSnapshot('rd-uuid', 'preview')[0].data.sponsors?.sponsors.map((s) => s.name)).toEqual(['Globex', 'Acme'])
  })

  it('a timer with fewer sponsors than it shows per slide is refused, on preview and on air', async () => {
    const row = {
      ...overlayRow, model: 'general-opening-timer-sponsors', data: { widget: { sponsors: [2, 1], sponsors_per_slide: 3 } },
    }
    for (const route of [preview, air]) {
      mockLookups({ id: 4, uuid: 'rd-uuid' }, row)
      const res = await route.POST(body({ overlayId: 9 }), P({ projectId: '3', id: '4' }))
      expect(res.status).toBe(400)
      expect((await res.json()).error.field_mapping[0].field).toBe('sponsors_per_slide')
    }
    expect(getSnapshot('rd-uuid', 'preview')).toEqual([])
  })

  describe('a HUD (team fields)', () => {
    const board = {
      ...overlayRow, id: 12, model: 'general-hud', template: 'Hud',
      data: { widget: { left_score: 0, right_score: 0 } },
    }
    // After the rundown + overlay lookups, resolveTeams reads teams, logos, then players (none here).
    const teamRows = (found: unknown[], logos: unknown[] = []) => dbMock.select
      .mockReturnValueOnce({ from: () => ({ where: () => Promise.resolve(found) }) })
      .mockReturnValueOnce({ from: () => ({ where: () => Promise.resolve(logos) }) })
      .mockReturnValueOnce({ from: () => ({ innerJoin: () => ({ where: () => ({ orderBy: () => Promise.resolve([]) }) }) }) })

    it('preview without both teams is refused with a field error and stages nothing', async () => {
      mockLookups({ id: 4, uuid: 'rd-uuid' }, board)
      const widget = { left_team: 1, left_score: 2, right_score: 0 }
      const res = await preview.POST(body({ overlayId: 12, widget }), P({ projectId: '3', id: '4' }))
      expect(res.status).toBe(400)
      expect((await res.json()).error.field_mapping).toEqual([{ field: 'right_team', message: 'Choose a team' }])
      expect(getSnapshot('rd-uuid', 'preview')).toEqual([])
      expect(dbMock.update).not.toHaveBeenCalled()
    })
    it('preview of the stored widget (no edits sent) is refused too while the teams are empty', async () => {
      mockLookups({ id: 4, uuid: 'rd-uuid' }, board)
      const res = await preview.POST(body({ overlayId: 12 }), P({ projectId: '3', id: '4' }))
      expect(res.status).toBe(400)
      expect(getSnapshot('rd-uuid', 'preview')).toEqual([])
    })
    it('preview with both teams stages their names and logos under data.teams', async () => {
      mockLookups({ id: 4, uuid: 'rd-uuid' }, board)
      teamRows([{ id: 1, name: 'Alpha' }, { id: 2, name: 'Bravo' }], [{ teamId: 2, photoType: 'ets_logo', url: '/b.png' }])
      const widget = { left_team: 1, right_team: 2, left_score: 2, right_score: 1 }
      const res = await preview.POST(body({ overlayId: 12, widget }), P({ projectId: '3', id: '4' }))
      expect(res.status).toBe(200)
      const [staged] = getSnapshot('rd-uuid', 'preview')
      expect(staged.data.widget).toEqual(widget)
      expect(staged.data.teams).toEqual({
        left_team: { id: 1, name: 'Alpha', logo: null, players: [] },
        right_team: { id: 2, name: 'Bravo', logo: '/b.png', players: [] },
      })
      // Only the ids are stored on the row — names are looked up on every take.
      expect(setMock).toHaveBeenCalledWith(expect.objectContaining({ data: { widget } }))
    })
    it('preview with a team that is not in this tournament is refused', async () => {
      mockLookups({ id: 4, uuid: 'rd-uuid' }, board)
      teamRows([{ id: 1, name: 'Alpha' }])
      const widget = { left_team: 1, right_team: 99, left_score: 0, right_score: 0 }
      const res = await preview.POST(body({ overlayId: 12, widget }), P({ projectId: '3', id: '4' }))
      expect(res.status).toBe(400)
      expect((await res.json()).error.field_mapping).toEqual([{ field: 'right_team', message: 'Team not found — pick it again' }])
      expect(getSnapshot('rd-uuid', 'preview')).toEqual([])
    })
    it('air straight from the row is refused while the teams are empty', async () => {
      mockLookups({ id: 4, uuid: 'rd-uuid' }, board)
      const res = await air.POST(body({ overlayId: 12 }), P({ projectId: '3', id: '4' }))
      expect(res.status).toBe(400)
      expect(getSnapshot('rd-uuid', 'air')).toEqual([])
    })
    it('air straight from the row resolves the stored teams', async () => {
      const stored = { left_team: 1, right_team: 2, left_score: 0, right_score: 0 }
      mockLookups({ id: 4, uuid: 'rd-uuid' }, { ...board, data: { widget: stored } })
      teamRows([{ id: 1, name: 'Alpha' }, { id: 2, name: 'Bravo' }])
      const res = await air.POST(body({ overlayId: 12 }), P({ projectId: '3', id: '4' }))
      expect(res.status).toBe(200)
      expect(getSnapshot('rd-uuid', 'air')[0].data.teams?.right_team.name).toBe('Bravo')
    })
  })
})
