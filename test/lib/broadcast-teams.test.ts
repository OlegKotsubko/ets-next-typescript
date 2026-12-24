// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest'

const dbMock = { select: vi.fn() }
vi.mock('@/db', () => ({ db: dbMock }))
vi.mock('@/lib/overlays/catalog', () => ({
  describeModel: (model: string) => (model === 'board'
    ? [{ name: 'left_team', input_type: 'team' }, { name: 'right_team', input_type: 'team' }, { name: 'left_score', input_type: 'number' }]
    : [{ name: 'text', input_type: 'text' }]),
}))
const { resolveTeams } = await import('@/lib/broadcast/teams')

// Queue the two lookups resolveTeams makes: teams, then their logos.
function rows(teamRows: unknown[], logoRows: unknown[] = []) {
  dbMock.select
    .mockReturnValueOnce({ from: () => ({ where: () => Promise.resolve(teamRows) }) })
    .mockReturnValueOnce({ from: () => ({ where: () => Promise.resolve(logoRows) }) })
}

describe('resolveTeams', () => {
  beforeEach(() => { vi.clearAllMocks() })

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
        left_team: { id: 1, name: 'Alpha', logo: '/a-ets.png' },
        right_team: { id: 2, name: 'Bravo', logo: '/b.png' },
      },
    })
  })
  it('a team with no logo resolves with logo null', async () => {
    rows([{ id: 1, name: 'Alpha' }])
    const r = await resolveTeams(3, 'board', { left_team: 1 })
    expect(r).toEqual({ ok: true, teams: { left_team: { id: 1, name: 'Alpha', logo: null } } })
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
