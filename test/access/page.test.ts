// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { drizzle } from 'drizzle-orm/pg-proxy'

const getSession = vi.fn()
let member = false
vi.mock('@/lib/auth', () => ({ auth: { api: { getSession: () => getSession() } } }))
vi.mock('@/db', () => ({ db: drizzle(async () => ({ rows: member ? [['u']] : [] })) }))
vi.mock('next/headers', () => ({ headers: async () => new Headers() }))
vi.mock('next/navigation', () => ({ redirect: (to: string) => { throw new Error(`redirect ${to}`) } }))
const { mayOpen, pageUser } = await import('@/lib/access/page')
const as = (role: string) => getSession.mockResolvedValue({ user: { id: 'u', name: 'U', email: 'u@x', role } })

describe('pages', () => {
  beforeEach(() => { member = false })
  it('send signed-out visitors to the login page', async () => {
    getSession.mockResolvedValue(null)
    await expect(pageUser()).rejects.toThrow('redirect /login')
  })
  it('open for the right role in an assigned tournament', async () => {
    as('title')
    expect(await mayOpen('rundowns', '3')).toBe(false)
    member = true
    expect(await mayOpen('rundowns', '3')).toBe(true)
    expect(await mayOpen('data', '3')).toBe(false)
  })
  it('open everywhere for a superadmin', async () => {
    as('superadmin')
    expect(await mayOpen('data', '3')).toBe(true)
  })
})
