// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest'

const getSessionMock = vi.fn()
vi.mock('@/lib/auth', () => ({ auth: { api: { getSession: (...a: unknown[]) => getSessionMock(...a) } } }))

const dbMock = { select: vi.fn(), insert: vi.fn(), update: vi.fn(), delete: vi.fn() }
vi.mock('@/db', () => ({ db: dbMock }))

const route = await import('@/app/api/projects/[projectId]/teams/route')
const idRoute = await import('@/app/api/projects/[projectId]/teams/[id]/route')

function body(o: unknown) {
  return new Request('http://localhost/x', { method: 'POST', body: JSON.stringify(o) })
}
// The entity list is ordered; its child rows are awaited straight after where().
const selectOnce = (rows: unknown[]) => ({
  from: () => ({ where: () => Object.assign(Promise.resolve(rows), { orderBy: () => Promise.resolve(rows) }) }),
})
const params = (o: Record<string, string>) => ({ params: Promise.resolve<any>(o) })

describe('teams composite route', () => {
  beforeEach(() => vi.clearAllMocks())

  it('POST writes the team plus its logos and roster', async () => {
    getSessionMock.mockResolvedValue({ user: { id: 'u1', role: 'superadmin' } })
    const teamReturning = vi.fn().mockResolvedValue([{ id: 4, projectId: 2, name: 'Alpha' }])
    const teamValues = vi.fn().mockReturnValue({ returning: teamReturning })
    const logoValues = vi.fn().mockResolvedValue(undefined)
    const rosterValues = vi.fn().mockResolvedValue(undefined)
    dbMock.insert
      .mockReturnValueOnce({ values: teamValues })
      .mockReturnValueOnce({ values: logoValues })
      .mockReturnValueOnce({ values: rosterValues })
    const res = await route.POST(
      body({
        name: 'Alpha',
        customFields: [{ name: 'Rank', value: '1' }],
        logos: [{ photoType: 'logo', url: 'https://x/l.png' }],
        roster: [{ playerId: 9, isCaptain: true, isStandIn: false }, { playerId: 3 }],
      }),
      params({ projectId: '2' }),
    )
    expect(res.status).toBe(201)
    expect(teamValues.mock.calls[0][0]).toMatchObject({ name: 'Alpha', projectId: 2, customFields: [{ name: 'Rank', value: '1' }] })
    expect(logoValues).toHaveBeenCalledWith([{ photoType: 'logo', url: 'https://x/l.png', teamId: 4 }])
    // The roster's order is the seating: seats count from 1.
    expect(rosterValues).toHaveBeenCalledWith([
      { playerId: 9, isCaptain: true, isStandIn: false, teamId: 4, seat: 1 },
      { playerId: 3, isCaptain: false, isStandIn: false, teamId: 4, seat: 2 },
    ])
  })

  it('PATCH stores the new seat order', async () => {
    getSessionMock.mockResolvedValue({ user: { id: 'u1', role: 'superadmin' } })
    dbMock.update.mockReturnValueOnce({ set: () => ({ where: () => ({ returning: () => Promise.resolve([{ id: 4 }]) }) }) })
    dbMock.delete.mockReturnValueOnce({ where: () => Promise.resolve() })
    const values = vi.fn().mockResolvedValue(undefined)
    dbMock.insert.mockReturnValueOnce({ values })
    const res = await idRoute.PATCH(body({ roster: [{ playerId: 3 }, { playerId: 9 }] }), params({ projectId: '2', id: '4' }))
    expect(res.status).toBe(200)
    expect(values.mock.calls[0][0].map((r: { playerId: number; seat: number }) => [r.playerId, r.seat])).toEqual([[3, 1], [9, 2]])
  })

  it('POST rejects a name shorter than 2 chars', async () => {
    getSessionMock.mockResolvedValue({ user: { id: 'u1', role: 'superadmin' } })
    const res = await route.POST(body({ name: 'A' }), params({ projectId: '2' }))
    expect(res.status).toBe(400)
  })

  it('POST rejects a roster larger than 10', async () => {
    getSessionMock.mockResolvedValue({ user: { id: 'u1', role: 'superadmin' } })
    const roster = Array.from({ length: 11 }, (_, i) => ({ playerId: i + 1 }))
    const res = await route.POST(body({ name: 'Alpha', roster }), params({ projectId: '2' }))
    expect(res.status).toBe(400)
  })

  it('GET returns each team with its own logos and roster (they seed the edit form)', async () => {
    getSessionMock.mockResolvedValue({ user: { id: 'u1', role: 'superadmin' } })
    dbMock.select
      .mockReturnValueOnce(selectOnce([{ id: 4, name: 'Alpha' }, { id: 5, name: 'Beta' }]))
      .mockReturnValueOnce(selectOnce([{ id: 1, teamId: 4, photoType: 'logo', url: '/media/2/a.png' }]))
      .mockReturnValueOnce(selectOnce([
        { id: 1, teamId: 4, playerId: 9, isCaptain: true, isStandIn: false },
        { id: 2, teamId: 5, playerId: 7, isCaptain: false, isStandIn: true },
      ]))
    const res = await route.GET(new Request('http://localhost/x'), params({ projectId: '2' }))
    expect(await res.json()).toEqual([
      {
        id: 4, name: 'Alpha',
        logos: [{ photoType: 'logo', url: '/media/2/a.png' }],
        roster: [{ playerId: 9, isCaptain: true, isStandIn: false }],
      },
      { id: 5, name: 'Beta', logos: [], roster: [{ playerId: 7, isCaptain: false, isStandIn: true }] },
    ])
  })

  it('GET skips the child queries when the project has no teams', async () => {
    getSessionMock.mockResolvedValue({ user: { id: 'u1', role: 'superadmin' } })
    dbMock.select.mockReturnValueOnce(selectOnce([]))
    const res = await route.GET(new Request('http://localhost/x'), params({ projectId: '2' }))
    expect(await res.json()).toEqual([])
    expect(dbMock.select).toHaveBeenCalledTimes(1)
  })

  it('POST accepts a locally uploaded logo path (/media/…), not only absolute URLs', async () => {
    getSessionMock.mockResolvedValue({ user: { id: 'u1', role: 'superadmin' } })
    const teamValues = vi.fn().mockReturnValue({ returning: vi.fn().mockResolvedValue([{ id: 4 }]) })
    const logoValues = vi.fn().mockResolvedValue(undefined)
    dbMock.insert
      .mockReturnValueOnce({ values: teamValues })
      .mockReturnValueOnce({ values: logoValues })
    const res = await route.POST(
      body({ name: 'Alpha', logos: [{ photoType: 'logo', url: '/media/2/a.png' }] }),
      params({ projectId: '2' }),
    )
    expect(res.status).toBe(201)
    expect(logoValues).toHaveBeenCalledWith([{ photoType: 'logo', url: '/media/2/a.png', teamId: 4 }])
  })
})
