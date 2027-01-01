// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { drizzle } from 'drizzle-orm/pg-proxy'
import { followUser, getSnapshot, publish, resetBus } from '@/lib/broadcast/bus'
import type { OverlayPayload } from '@/lib/broadcast/types'

// A small tournament: rundown 4 of tournament 3 belongs to Ben. The database
// answers a query on it only when the asker's conditions allow it.
const queries: { sql: string; params: unknown[] }[] = []
let userId = 'anna'
let role = 'title'
vi.mock('@/lib/auth', () => ({
  auth: { api: { getSession: async () => ({ user: { id: userId, name: 'N', email: 'n@x', role } }) } },
}))
vi.mock('@/db', () => ({
  db: drizzle(async (sql, params) => {
    queries.push({ sql, params })
    if (sql.includes('from "project_members"')) return { rows: [['x']] }
    if (/(from|update|delete from) "rundowns"/.test(sql) && (!sql.includes('"rundowns"."user_id" = ') || params.includes('ben'))) {
      return { rows: [[4, 'uuid', 3, 'ben', 'Ben show', null, '2026-01-01', '2026-01-01']] }
    }
    return { rows: [] }
  }),
}))
const { findRundown, findOverlay } = await import('@/lib/access/rundown')
const P = { params: Promise.resolve({ projectId: '3', id: '4', overlayId: '5' }) }

const modules = {
  // @ts-expect-error Vite's own; its types are not part of the Next.js setup
  ...import.meta.glob('/app/api/projects/[[]projectId[]]/rundowns/[[]id[]]/**/route.ts'),
} as Record<string, () => Promise<Record<string, (req: Request, ctx: typeof P) => Promise<Response>>>>
const routes = (await Promise.all(Object.entries(modules).map(async ([file, load]) => {
  const handlers = await load()
  return ['GET', 'POST', 'PATCH', 'DELETE'].filter((m) => m in handlers)
    .map((method) => ({ path: file.split('[id]/')[1], method, handler: handlers[method] }))
}))).flat()
const bodies: Record<string, object> = {
  'overlays/route.ts': { model: 'general-text' },
  'overlays/reorder/route.ts': { orderedIds: [5] },
  'broadcast/event/route.ts': { overlayId: 5, action: 'start', channel: 'air' },
}
const call = ({ path, method, handler }: (typeof routes)[number]) => handler(new Request('http://localhost/x', {
  method, ...(method === 'GET' ? {} : { body: JSON.stringify(bodies[path] ?? { overlayId: 5, channel: 'air' }) }),
}), P)
/** Queries that touch a rundown's overlays or change something. */
const reached = () => queries.filter(({ sql }) => /"rundown_overlays"/.test(sql))

describe('rundowns are their owner\'s', () => {
  beforeEach(() => { queries.length = 0; userId = 'anna'; role = 'title' })
  const everyone = ['title', 'superadmin'].flatMap((as) => routes.map((route) => ({ ...route, as })))

  it('finds every route', () => { expect(routes.length).toBeGreaterThanOrEqual(15) })

  it.each(everyone)('$method $path: another $as gets 404 and reaches nothing', async ({ as, ...route }) => {
    role = as
    expect((await call(route)).status).toBe(404)
    expect(reached()).toEqual([])
  })

  it('opens for the owner, within its tournament', async () => {
    const ben = { id: 'ben', name: '', email: '', roles: ['title' as const] }
    expect(await findRundown(ben, '3', '4')).toMatchObject({ id: 4 })
    expect(queries[0].sql).toContain('"rundowns"."project_id" = ')
  })

  it('deleting one takes its titles off preview and air', async () => {
    resetBus()
    userId = 'ben'
    const title = { id: 5, model: 'm', layer: 1 } as unknown as OverlayPayload
    publish('uuid', 'preview', { type: 'preview', data: [title] })
    publish('uuid', 'air', { type: 'air', data: [title] })
    const heard = vi.fn()
    followUser({ userId: 'ben', projectId: 3 }, heard)
    const { DELETE } = await import('@/app/api/projects/[projectId]/rundowns/[id]/route')
    expect((await DELETE(new Request('http://localhost/x', { method: 'DELETE' }), P)).status).toBe(204)
    expect(getSnapshot('uuid', 'preview')).toEqual([])
    expect(getSnapshot('uuid', 'air')).toEqual([])
    expect(heard.mock.calls).toEqual([[[{ overlayId: 5, action: 'off' }]]])
    const deletes = queries.filter(({ sql }) => sql.startsWith('delete'))
    expect(deletes.map(({ sql }) => sql.split(' ')[2])).toEqual(['"rundown_overlays"', '"rundowns"'])
    expect(deletes.map(({ params }) => params)).toEqual([[4], [4]])
  })

  it.each(['title', 'superadmin'])('a %s lists only their own', async (as) => {
    role = as
    const list = await import('@/app/api/projects/[projectId]/rundowns/route')
    await list.GET(new Request('http://localhost/x'), P)
    expect(queries.at(-1)!.sql).toContain('"rundowns"."user_id" = $2')
    expect(queries.at(-1)!.params).toEqual([3, 'anna'])
  })

  it('an overlay must belong to the rundown', async () => {
    expect(await findOverlay('4', 9)).toBeUndefined()
    expect(queries[0].sql).toContain('("rundown_overlays"."id" = $1 and "rundown_overlays"."rundown_id" = $2)')
    expect(queries[0].params).toEqual([9, 4])
  })
})
