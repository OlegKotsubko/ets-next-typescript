// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest'

const dbMock = { select: vi.fn() }
vi.mock('@/db', () => ({ db: dbMock }))
vi.mock('@/lib/overlays/catalog', () => ({
  describeModel: (model: string) => (model === 'board'
    ? [{ name: 'left_team', input_type: 'team' }, { name: 'right_team', input_type: 'team' }, { name: 'left_score', input_type: 'number' }]
    : [{ name: 'text', input_type: 'text' }, ...(model === 'roster' ? [{ name: 'team', input_type: 'team', needs_players: true }] : [])]),
}))
const { resolveTeams } = await import('@/lib/broadcast/teams')

// Queue the lookups resolveTeams makes: teams, their logos, their players in
// seat order, and (only when there are players) the players' photos.
function rows(teamRows: unknown[], logoRows: unknown[] = [], memberRows: unknown[] = [], photoRows: unknown[] = []) {
  dbMock.select
    .mockReturnValueOnce({ from: () => ({ where: () => Promise.resolve(teamRows) }) })
    .mockReturnValueOnce({ from: () => ({ where: () => Promise.resolve(logoRows) }) })
    .mockReturnValueOnce({ from: () => ({ innerJoin: () => ({ where: () => ({ orderBy: () => Promise.resolve(memberRows) }) }) }) })
  if (memberRows.length) dbMock.select.mockReturnValueOnce({ from: () => ({ where: () => Promise.resolve(photoRows) }) })
}
const member = (teamId: number, id: number, nickname: string, over = {}) => ({
  teamId, id, nickname, firstName: null, lastName: null, country: null, isCaptain: false, isStandIn: false, ...over,
})

describe('resolveTeams', () => {
  beforeEach(() => { dbMock.select.mockReset() })

  it('a model without team fields needs no lookup', async () => {
    expect(await resolveTeams(3, 'text', { text: 'hi' })).toEqual({ ok: true, teams: {} })
    expect(dbMock.select).not.toHaveBeenCalled()
  })
  it('resolves each team field to the team name and its ETS logo (falling back to the plain logo)', async () => {
    rows([{ id: 1, name: 'Alpha' }, { id: 2, name: 'Bravo' }], [
      { teamId: 1, photoType: 'logo', url: '/a.png' },
      { teamId: 1, photoType: 'ets_logo', url: '/a-ets.png' },
      { teamId: 2, photoType: 'logo', url: '/b.png' },
    ])
    expect(await resolveTeams(3, 'board', { left_team: 1, right_team: 2, left_score: 0 })).toEqual({
      ok: true,
      teams: {
        left_team: { id: 1, name: 'Alpha', logo: '/a-ets.png', players: [] },
        right_team: { id: 2, name: 'Bravo', logo: '/b.png', players: [] },
      },
    })
  })
  it('a team with no logo resolves with logo null', async () => {
    rows([{ id: 1, name: 'Alpha' }])
    const r = await resolveTeams(3, 'board', { left_team: 1 })
    expect(r).toEqual({ ok: true, teams: { left_team: { id: 1, name: 'Alpha', logo: null, players: [] } } })
  })
  it('gives each team its players in seat order, with their photos by type', async () => {
    rows(
      [{ id: 1, name: 'Alpha' }, { id: 2, name: 'Bravo' }],
      [],
      [member(1, 30, 'Zed', { isCaptain: true }), member(2, 20, 'Yan'), member(1, 10, 'Ann', { isStandIn: true })],
      [{ playerId: 10, photoType: 'avatar', url: '/ann.png' }, { playerId: 10, photoType: 'left', url: '/ann-l.png' }],
    )
    const r = await resolveTeams(3, 'board', { left_team: 1, right_team: 2 })
    if (!r.ok) throw new Error('refused')
    expect(r.teams.left_team.players).toEqual([
      { id: 30, seat: 1, nickname: 'Zed', firstName: null, lastName: null, country: null, isCaptain: true, isStandIn: false, photos: {} },
      {
        id: 10, seat: 2, nickname: 'Ann', firstName: null, lastName: null, country: null, isCaptain: false, isStandIn: true,
        photos: { avatar: '/ann.png', left: '/ann-l.png' },
      },
    ])
    expect(r.teams.right_team.players.map((p) => [p.seat, p.nickname])).toEqual([[1, 'Yan']])
  })
  it('a title that draws players is refused for a team without any', async () => {
    rows([{ id: 1, name: 'Alpha' }])
    expect(await resolveTeams(3, 'roster', { team: 1 })).toEqual({
      ok: false, field_mapping: [{ field: 'team', message: 'This team has no players — add them in Data → Teams' }],
    })
    rows([{ id: 1, name: 'Alpha' }], [], [member(1, 30, 'Zed')])
    expect((await resolveTeams(3, 'roster', { team: 1 })).ok).toBe(true)
  })
  it('an id that is not a team of this tournament comes back as a field error', async () => {
    rows([{ id: 1, name: 'Alpha' }]) // 9 was deleted, or belongs to another tournament
    expect(await resolveTeams(3, 'board', { left_team: 1, right_team: 9 })).toEqual({
      ok: false, field_mapping: [{ field: 'right_team', message: 'Team not found — pick it again' }],
    })
  })
  it('the same team on both sides is looked up once', async () => {
    rows([{ id: 1, name: 'Alpha' }])
    const r = await resolveTeams(3, 'board', { left_team: 1, right_team: 1 })
    expect(r.ok && Object.keys(r.teams)).toEqual(['left_team', 'right_team'])
  })
})
