// @vitest-environment node
import { describe, it, expect } from 'vitest'

// Each test cold-imports @/lib/auth (better-auth + drizzle adapter + @/db) — a
// heavy first import that can exceed the default 5s timeout under CPU contention
// (e.g. the whole suite running in parallel). Give the file generous headroom.
const T = 20000

// Dummy env so importing @/lib/auth (which pulls in @/db) never needs a live DB.
process.env.DATABASE_URL ||= 'postgresql://test:test@localhost:5432/test'
process.env.BETTER_AUTH_SECRET ||= 'test-secret-at-least-32-chars-long!!'
process.env.BETTER_AUTH_URL ||= 'http://localhost:3000'

describe('auth', () => {
  it('has no public sign-up', async () => {
    const { auth } = await import('@/lib/auth')
    expect(auth.options.emailAndPassword.disableSignUp).toBe(true)
  }, T)
  it('answers 404 to account management: only /api/users reaches it', async () => {
    const { auth } = await import('@/lib/auth')
    const route = await import('@/app/api/auth/[...all]/route')
    const paths = [...Object.values(auth.options.plugins[0].endpoints).map((e) => e.path), '/change-password']
    expect(paths).toEqual(expect.arrayContaining(['/admin/set-role', '/admin/create-user', '/admin/impersonate-user']))
    for (const path of paths) {
      const url = `${process.env.BETTER_AUTH_URL}/api/auth${path}`
      const res = await route.POST(new Request(url, { method: 'POST', body: '{}', headers: { 'content-type': 'application/json' } }))
      expect([path, res.status]).toEqual([path, 404])
    }
  }, T)
})
