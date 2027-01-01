// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { drizzle } from 'drizzle-orm/pg-proxy'
import { APIError } from 'better-auth/api'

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
const root = await import('@/app/api/users/route')
const item = await import('@/app/api/users/[id]/route')
const mine = await import('@/app/api/users/me/password/route')

const send = (o: unknown) => new Request('http://localhost/x', { method: 'POST', body: JSON.stringify(o) })
const at = (id: string) => ({ params: Promise.resolve({ id }) })
const anna = {
  name: 'Anna', email: 'anna@x.tv', password: 'long-enough', roles: ['title', 'midi'], projectIds: [3, 4],
}

beforeEach(() => {
  vi.resetAllMocks()
  queries.length = 0
  answers = []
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

  it('deletes through the login library, which refuses your own account', async () => {
    expect((await item.DELETE(send({}), at('a'))).status).toBe(204)
    expect(api.removeUser.mock.calls[0][0].body).toEqual({ userId: 'a' })
    api.removeUser.mockRejectedValue(new APIError('BAD_REQUEST', { message: 'You cannot remove yourself' }))
    expect((await item.DELETE(send({}), at('boss'))).status).toBe(400)
  })
})
