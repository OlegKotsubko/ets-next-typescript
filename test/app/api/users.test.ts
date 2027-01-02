// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { drizzle } from 'drizzle-orm/pg-proxy'
import { getTableColumns, type Table } from 'drizzle-orm'
import { APIError } from 'better-auth/api'
import { rundownOverlays, rundowns } from '@/db/schema'
import { getSnapshot, publish, resetBus } from '@/lib/broadcast/bus'
import type { OverlayPayload } from '@/lib/broadcast/types'

const api = {
  getSession: vi.fn(), createUser: vi.fn(), adminUpdateUser: vi.fn(),
  setUserPassword: vi.fn(), revokeUserSessions: vi.fn(), removeUser: vi.fn(), changePassword: vi.fn(),
}
vi.mock('@/lib/auth', () => ({ auth: { api } }))
const queries: { sql: string; params: unknown[] }[] = []
let answers: unknown[][][] = []
vi.mock('@/db', () => ({
  db: drizzle(async (sql, params) => { queries.push({ sql, params }); return { rows: answers.shift() ?? [] } }),
}))
const deleteFiles = vi.fn()
vi.mock('@/lib/storage/cleanup', async (original) => ({
  ...await original<typeof import('@/lib/storage/cleanup')>(),
  deleteUnreferencedMedia: (...args: unknown[]) => deleteFiles(...args),
}))
const root = await import('@/app/api/users/route')
const item = await import('@/app/api/users/[id]/route')
const mine = await import('@/app/api/users/me/password/route')

const send = (o: unknown) => new Request('http://localhost/x', { method: 'POST', body: JSON.stringify(o) })
const at = (id: string) => ({ params: Promise.resolve({ id }) })
/** A row as the driver returns it: values in column order. */
const rowOf = (table: Table, values: Record<string, unknown>) => Object.keys(getTableColumns(table)).map((k) => values[k] ?? null)
const anna = {
  name: 'Anna', email: 'anna@x.tv', password: 'long-enough', roles: ['title', 'midi'], projectIds: [3, 4],
}

beforeEach(() => {
  vi.resetAllMocks()
  queries.length = 0
  answers = []
  resetBus()
  api.getSession.mockResolvedValue({ user: { id: 'boss', name: 'Boss', email: 'b@x', role: 'superadmin' } })
  api.createUser.mockResolvedValue({ user: { id: 'new' } })
})

describe('users API', () => {
  it('lists accounts with roles and tournaments, never secrets', async () => {
    answers = [[['a', 'Anna', 'anna@x.tv', 'midi,title', true]], [['a', 3], ['b', 4]]]
    const res = await root.GET(new Request('http://localhost/x'))
    expect(await res.json()).toEqual([
      { id: 'a', name: 'Anna', email: 'anna@x.tv', roles: ['title', 'midi'], blocked: true, projectIds: [3] },
    ])
  })

  it('creates an account and assigns the tournaments that exist', async () => {
    answers = [[], [[3]]] // delete old rows, then which tournaments exist
    const res = await root.POST(send(anna))
    expect(res.status).toBe(201)
    expect(api.createUser.mock.calls[0][0].body).toEqual({
      name: 'Anna', email: 'anna@x.tv', password: 'long-enough', role: ['title', 'midi'],
    })
    expect(queries[2].sql).toMatch(/^insert into "project_members"/)
    expect(queries[2].params).toEqual(['new', 3])
  })

  it.each([
    { name: 'anna@x.tv' }, { name: ' ' }, { email: 'nope' }, { password: 'short' }, { roles: [] }, { roles: ['god'] },
  ])('refuses %o', async (bad) => {
    expect((await root.POST(send({ ...anna, ...bad }))).status).toBe(400)
    expect(api.createUser).not.toHaveBeenCalled()
  })

  it('passes on why the login library refused', async () => {
    api.createUser.mockRejectedValue(new APIError('BAD_REQUEST', { message: 'User already exists. Use another email.' }))
    const res = await root.POST(send(anna))
    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({ error: 'User already exists. Use another email.' })
    expect(queries).toEqual([])
  })

  it('edits an account; a new password signs that user out', async () => {
    const res = await item.PATCH(send({ ...anna, blocked: true }), at('a'))
    expect(res.status).toBe(200)
    expect(api.adminUpdateUser.mock.calls[0][0].body).toEqual({
      userId: 'a',
      data: { name: 'Anna', email: 'anna@x.tv', role: ['title', 'midi'], banned: true, banReason: null, banExpires: null },
    })
    expect(api.setUserPassword.mock.calls[0][0].body).toEqual({ userId: 'a', newPassword: 'long-enough' })
    expect(api.revokeUserSessions.mock.calls[0][0].body).toEqual({ userId: 'a' })
  })

  it('tells a blocked user so on their next press, until they are unblocked', async () => {
    answers = [[['tok']]] // the sessions Anna has open when she is blocked
    expect((await item.PATCH(send({ ...anna, password: '', blocked: true }), at('a'))).status).toBe(200)
    expect(queries[0]).toMatchObject({ sql: expect.stringMatching(/^select "token" from "sessions"/), params: ['a'] })

    api.getSession.mockResolvedValue(null)
    const press = async (token: string, banned: boolean) => {
      answers = [[[banned]]]
      const res = await root.GET(new Request('http://localhost/x', { headers: { cookie: `better-auth.session_token=${token}.signature` } }))
      expect(res.status).toBe(401)
      return (await res.json()).error
    }
    expect(await press('tok', true)).toMatch(/account is blocked/)
    expect(await press('tok', false)).toMatch(/signed out/)
    expect(await press('another', true)).toMatch(/signed out/)
  })

  it('takes the titles of a blocked user off air and preview, once they can no longer press anything', async () => {
    const title = { id: 9, model: 'm', layer: 1 } as unknown as OverlayPayload
    for (const uuid of ['hers', 'other']) {
      publish(uuid, 'air', { type: 'air', data: [title] })
      publish(uuid, 'preview', { type: 'preview', data: [title] })
    }
    api.adminUpdateUser.mockImplementationOnce(async () => { expect(getSnapshot('hers', 'air')).toHaveLength(1) })
    answers = [[], [['hers', 3]]] // her sessions, then her rundowns
    expect((await item.PATCH(send({ ...anna, password: '', blocked: true }), at('a'))).status).toBe(200)
    expect(queries[1]).toMatchObject({ sql: expect.stringMatching(/from "rundowns" where "rundowns"."user_id" = \$1/), params: ['a'] })
    expect(getSnapshot('hers', 'air')).toEqual([])
    expect(getSnapshot('hers', 'preview')).toEqual([])
    expect(getSnapshot('other', 'air')).toHaveLength(1)

    // A press the server accepted just before the block arrives late.
    const late = () => publish('hers', 'air', { type: 'air', data: [title] }, { userId: 'a', projectId: 3 })
    late()
    expect(getSnapshot('hers', 'air')).toEqual([])
    await item.PATCH(send({ ...anna, password: '', blocked: false }), at('a'))
    late()
    expect(getSnapshot('hers', 'air')).toHaveLength(1)
  })

  it('leaves titles on air when the block is refused, or when the edit is not a block', async () => {
    publish('hers', 'air', { type: 'air', data: [{ id: 9, model: 'm', layer: 1 } as unknown as OverlayPayload] })
    await item.PATCH(send({ ...anna, password: '', blocked: false }), at('a'))
    api.adminUpdateUser.mockRejectedValue(new APIError('NOT_FOUND', { message: 'User not found' }))
    expect((await item.PATCH(send({ ...anna, password: '', blocked: true }), at('a'))).status).toBe(404)
    expect(queries.some((q) => q.sql.includes('from "rundowns"'))).toBe(false)
    expect(getSnapshot('hers', 'air')).toHaveLength(1)
  })

  it('an empty password keeps the current one', async () => {
    await item.PATCH(send({ ...anna, password: '', blocked: false }), at('a'))
    expect(api.adminUpdateUser).toHaveBeenCalled()
    expect(api.setUserPassword).not.toHaveBeenCalled()
    expect(api.revokeUserSessions).not.toHaveBeenCalled()
  })

  it('you cannot block yourself or give up your own superadmin role', async () => {
    const me = { ...anna, password: '', blocked: false, roles: ['superadmin'] }
    expect((await item.PATCH(send({ ...me, blocked: true }), at('boss'))).status).toBe(400)
    expect((await item.PATCH(send({ ...me, roles: ['title'] }), at('boss'))).status).toBe(400)
    expect(api.adminUpdateUser).not.toHaveBeenCalled()
    expect((await item.PATCH(send(me), at('boss'))).status).toBe(200)
  })

  it('changes your own password, checking the current one and passing on the new session', async () => {
    api.changePassword.mockResolvedValue(new Response('{}', { headers: { 'set-cookie': 'session=new' } }))
    const res = await mine.POST(send({ currentPassword: 'old', newPassword: 'long-enough' }))
    expect(res.headers.get('set-cookie')).toBe('session=new')
    expect(api.changePassword.mock.calls[0][0]).toMatchObject({
      body: { currentPassword: 'old', newPassword: 'long-enough', revokeOtherSessions: true }, asResponse: true,
    })
    expect((await mine.POST(send({ currentPassword: 'old', newPassword: 'short' }))).status).toBe(400)
  })

  it('deletes the rundowns and templates of a user with the account, taking their titles off air', async () => {
    const title = { id: 9, model: 'm', layer: 1 } as unknown as OverlayPayload
    for (const uuid of ['hers', 'other']) {
      publish(uuid, 'air', { type: 'air', data: [title] })
      publish(uuid, 'preview', { type: 'preview', data: [title] })
    }
    answers = [
      [rowOf(rundownOverlays, { id: 9, projectId: 3, inMixer: 'mixer.webm' })],
      [rowOf(rundowns, { id: 1, projectId: 3, uuid: 'hers', image: 'cover.png' })],
    ]
    expect((await item.DELETE(send({}), at('a'))).status).toBe(204)
    expect(queries[0].sql).toMatch(/^delete from "rundown_overlays" where .*"rundowns"."user_id" = \$1/)
    expect(queries[1].sql).toMatch(/^delete from "rundowns" where "rundowns"."user_id" = \$1/)
    expect(queries.map((q) => q.params)).toEqual([['a'], ['a']])
    expect(getSnapshot('hers', 'air')).toEqual([])
    expect(getSnapshot('hers', 'preview')).toEqual([])
    expect(getSnapshot('other', 'air')).toHaveLength(1)
    expect(deleteFiles.mock.calls).toEqual([[3, ['mixer.webm', 'cover.png']]])
    expect(api.removeUser.mock.calls[0][0].body).toEqual({ userId: 'a' })
  })

  it('a press under way while its user is deleted reaches nothing', async () => {
    const title = { id: 9, model: 'm', layer: 1 } as unknown as OverlayPayload
    const late = () => publish('hers', 'air', { type: 'air', data: [title] }, { userId: 'a', projectId: 3 })
    answers = [[], [rowOf(rundowns, { id: 1, projectId: 3, uuid: 'hers' })]]
    api.removeUser.mockImplementationOnce(async () => { late() }) // rundowns gone, account not yet
    expect((await item.DELETE(send({}), at('a'))).status).toBe(204)
    late()
    expect(getSnapshot('hers', 'air')).toEqual([])
  })

  const failures = [new APIError('BAD_REQUEST', { message: 'No' }), new Error('database down')]
  it.each(failures)('a user who could not be deleted can still go on air (%s)', async (err) => {
    api.removeUser.mockRejectedValue(err)
    await item.DELETE(send({}), at('a')).catch(() => {})
    const title = { id: 9, model: 'm', layer: 1 } as unknown as OverlayPayload
    publish('hers', 'air', { type: 'air', data: [title] }, { userId: 'a', projectId: 3 })
    expect(getSnapshot('hers', 'air')).toHaveLength(1)
  })

  it('refuses to delete your own account before touching your rundowns', async () => {
    expect((await item.DELETE(send({}), at('boss'))).status).toBe(400)
    expect(queries).toEqual([])
    expect(api.removeUser).not.toHaveBeenCalled()
  })

  it('passes on why the login library refused to delete', async () => {
    api.removeUser.mockRejectedValue(new APIError('NOT_FOUND', { message: 'User not found' }))
    expect((await item.DELETE(send({}), at('gone'))).status).toBe(404)
  })
})
