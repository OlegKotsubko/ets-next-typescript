// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest'

const dbMock = { select: vi.fn() }
vi.mock('@/db', () => ({ db: dbMock }))
const { resolveSponsors } = await import('@/lib/broadcast/sponsors')

const TIMER = 'general-opening-timer-sponsors'
const rows = (r: unknown[]) => dbMock.select.mockReturnValueOnce({ from: () => ({ where: () => Promise.resolve(r) }) })

describe('resolveSponsors', () => {
  beforeEach(() => { vi.clearAllMocks() })

  it('needs no lookup without a sponsors field, or with nothing picked', async () => {
    expect(await resolveSponsors(3, 'general-text', { text: 'hi' })).toEqual({ ok: true, sponsors: {} })
    expect(await resolveSponsors(3, TIMER, { sponsors: [] })).toEqual({ ok: true, sponsors: {} })
    expect(dbMock.select).not.toHaveBeenCalled()
  })
  it('returns names and logos in the picked order', async () => {
    rows([{ id: 1, name: 'Acme', logo: '/a.png' }, { id: 2, name: 'Globex', logo: null }])
    expect(await resolveSponsors(3, TIMER, { sponsors: [2, 1] })).toEqual({
      ok: true,
      sponsors: { sponsors: [{ id: 2, name: 'Globex', logo: null }, { id: 1, name: 'Acme', logo: '/a.png' }] },
    })
  })
  it('a sponsor that is not in this tournament comes back as a field error', async () => {
    rows([{ id: 1, name: 'Acme', logo: '/a.png' }])
    expect(await resolveSponsors(3, TIMER, { sponsors: [1, 9] })).toEqual({
      ok: false, field_mapping: [{ field: 'sponsors', message: 'A picked sponsor was deleted — remove it' }],
    })
  })
})
