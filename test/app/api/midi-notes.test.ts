// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { drizzle } from 'drizzle-orm/pg-proxy'
import { publish, resetBus } from '@/lib/broadcast/bus'
import type { OverlayPayload } from '@/lib/broadcast/types'

const getSession = vi.fn()
vi.mock('@/lib/auth', () => ({ auth: { api: { getSession: () => getSession() } } }))
// The real query builder over a recording driver: what is asserted is the SQL
// that would reach Postgres, with its parameters.
const queries: { sql: string; params: unknown[] }[] = []
let answers: unknown[][][] = []
vi.mock('@/db', () => ({
  db: drizzle(async (sql, params) => {
    queries.push({ sql, params })
    return { rows: answers.shift() ?? [] }
  }),
}))

const root = await import('@/app/api/projects/[projectId]/midi-notes/route')
const item = await import('@/app/api/projects/[projectId]/midi-notes/[id]/route')
const reorder = await import('@/app/api/projects/[projectId]/midi-notes/reorder/route')
const titles = await import('@/app/api/projects/[projectId]/midi-notes/titles/route')
const stream = await import('@/app/api/projects/[projectId]/midi-notes/stream/route')
const users = await import('@/app/api/projects/[projectId]/users/route')

const get = (query = '') => new Request(`http://localhost/x${query}`)
const send = (o: unknown) => new Request('http://localhost/x', { method: 'POST', body: JSON.stringify(o) })
const P = { params: Promise.resolve({ projectId: '3', id: '7' }) }
const valid = { overlayId: 9, name: 'Finals - Timer START', color: 2, action: 'start', note: 12, velocity: 100 }
const timer = [['general-opening-timer']] // the overlay lookup's answer: its model
const row = [7, 'anna', 3, 9, valid.name, 2, 'start', 12, 100, 0, '2026-01-01 00:00:00', '2026-01-01 00:00:00']
/** The query is limited to Anna's notes in tournament 3. */
function expectOwn(q: { sql: string; params: unknown[] }) {
  const where = q.sql.slice(q.sql.lastIndexOf(' where '))
  expect(where).toContain('"midi_notes"."user_id" = ')
  expect(where).toContain('"midi_notes"."project_id" = ')
  expect(q.params).toEqual(expect.arrayContaining(['anna', 3]))
}

beforeEach(() => {
  queries.length = 0
  answers = []
  resetBus()
  getSession.mockResolvedValue({ user: { id: 'anna', role: 'superadmin' } })
})

describe('midi notes', () => {
  it('every route needs a session', async () => {
    getSession.mockResolvedValue(null)
    const all = [
      root.GET(get(), P), root.POST(send(valid), P), item.PATCH(send(valid), P), item.DELETE(get(), P),
      reorder.POST(send({ orderedIds: [1] }), P), titles.GET(get('?sender=ben'), P), stream.GET(get('?sender=ben'), P), users.GET(get(), P),
    ]
    expect((await Promise.all(all)).map((r) => r.status)).toEqual(all.map(() => 401))
    expect(queries).toEqual([])
  })

  it('lists only the user\'s own notes, in their order, with each title\'s sender', async () => {
    answers = [[[7, 9, valid.name, 2, 'start', 12, 100, 'ben']]]
    const res = await root.GET(get(), P)
    expect(await res.json()).toEqual([{ id: 7, ...valid, senderId: 'ben' }])
    expectOwn({ ...queries[0], sql: queries[0].sql.split(' order by ')[0] })
    expect(queries[0].sql).toMatch(/order by "midi_notes"."order"/)
  })

  it('creates a note for the signed-in user, whatever the body says', async () => {
    answers = [timer, [[4]], [row]]
    const res = await root.POST(send({ ...valid, userId: 'ben', projectId: 99 }), P)
    expect(res.status).toBe(201)
    expect(queries[0].params).toEqual(expect.arrayContaining([9, 3])) // the title must be in this tournament
    const insert = queries[2]
    expect(insert.sql).toMatch(/^insert into "midi_notes"/)
    expect(insert.params).toEqual(expect.arrayContaining(['anna', 3, 9, 'start', 12, 100]))
    expect(insert.params).not.toContain('ben')
    expect(insert.params).not.toContain(99)
  })

  it('refuses a title from another tournament', async () => {
    answers = [[]]
    const res = await root.POST(send(valid), P)
    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({ error: 'This title is not in this tournament' })
  })

  it('refuses an action the title does not declare', async () => {
    answers = [[['general-text']]]
    const res = await root.POST(send(valid), P)
    expect(res.status).toBe(400)
    expect(queries).toHaveLength(1)
  })

  it.each([
    { note: '' }, { note: null }, { note: -1 }, { note: 128 }, { velocity: 0 }, { velocity: 128 }, { name: ' ' }, { color: 8 },
  ])('refuses %o', async (bad) => {
    expect((await root.POST(send({ ...valid, ...bad }), P)).status).toBe(400)
    expect(queries).toEqual([])
  })

  it('edits only the user\'s own note', async () => {
    answers = [timer, []]
    const res = await item.PATCH(send(valid), P)
    expect(res.status).toBe(404)
    expect(queries[1].sql).toMatch(/^update "midi_notes"/)
    expectOwn({ ...queries[1], sql: queries[1].sql.split(' returning ')[0] })
  })

  it('deletes only the user\'s own note', async () => {
    const res = await item.DELETE(get(), P)
    expect(res.status).toBe(404)
    expect(queries[0].sql).toMatch(/^delete from "midi_notes"/)
    expectOwn({ ...queries[0], sql: queries[0].sql.split(' returning ')[0] })
  })

  it('reorders only the user\'s own notes', async () => {
    const res = await reorder.POST(send({ orderedIds: [8, 7] }), P)
    expect(res.status).toBe(204)
    expect(queries).toHaveLength(2)
    queries.forEach(expectOwn)
  })
})

describe('sender', () => {
  it('lists the titles of the rundowns the sender created in this tournament', async () => {
    answers = [[[9, 'general-text', 'Finals', 'Intro']]]
    const res = await titles.GET(get('?sender=ben'), P)
    expect(await res.json()).toEqual([{ id: 9, model: 'general-text', label: 'Finals - Intro' }])
    expect(queries[0].params).toEqual(expect.arrayContaining(['ben', 3]))
  })

  it('needs to know which sender', async () => {
    expect((await titles.GET(get(), P)).status).toBe(400)
    expect((await stream.GET(get(), P)).status).toBe(400)
  })

  it('offers only people who can run titles in this tournament, by id and name', async () => {
    answers = [
      [['boss', 'Boss', 'superadmin'], ['anna', 'Anna', 'midi,title'], ['ben', 'Ben', 'title'], ['cat', 'Cat', 'data']],
      [['anna'], ['cat']],
    ]
    const res = await users.GET(get(), P)
    expect(await res.json()).toEqual([{ id: 'boss', name: 'Boss' }, { id: 'anna', name: 'Anna' }])
    expect(queries[0].sql).not.toContain('email')
  })

  it('streams what the sender changes on air, and stops when the page leaves', async () => {
    const leave = new AbortController()
    const res = await stream.GET(new Request('http://localhost/x?sender=ben', { signal: leave.signal }), P)
    expect(res.headers.get('content-type')).toBe('text/event-stream')
    const reader = res.body!.getReader()
    const read = async () => new TextDecoder().decode((await reader.read()).value)
    await read() // the opening comment
    const live = { id: 9, model: 'general-text', data: { widget: {} } } as OverlayPayload
    publish('rd', 'air', { type: 'air', data: [live] }, { userId: 'ben', projectId: 3 })
    expect(await read()).toBe('event: changes\ndata: [{"overlayId":9,"action":"on"}]\n\n')
    leave.abort()
    expect((await reader.read()).done).toBe(true)
  })
})
