// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { config } from 'dotenv'

config({ path: ['.env.local', '.env'] })
process.env.BETTER_AUTH_URL ||= 'http://localhost:3000'
const hasEnv = Boolean(process.env.DATABASE_URL && process.env.BETTER_AUTH_SECRET)

// Requires a migrated Neon branch (0016 applied). Skipped when env is unset.
describe.skipIf(!hasEnv)('auth round-trip', () => {
  it('blocks public sign-up; a created user signs in with their roles; blocking signs them out', async () => {
    const { auth } = await import('@/lib/auth')
    const { db } = await import('@/db')
    const { users } = await import('@/db/schema')
    const { eq } = await import('drizzle-orm')

    const email = `e2e-${Date.now()}@example.com`
    const password = 'roundtrip-password-1'
    const signIn = () => auth.api.signInEmail({ body: { email, password }, asResponse: true })

    try {
      // 1. Nobody can sign themselves up.
      await expect(auth.api.signUpEmail({ body: { email, password, name: 'E2E' } })).rejects.toThrow()

      // 2. A trusted server call (scripts/create-user.ts) can create an account.
      const { user } = await auth.api.createUser({ body: { email, password, name: 'E2E', role: ['title', 'midi'] } })

      // 3. Sign in -> session cookie -> the user with their roles.
      const setCookie = (await signIn()).headers.get('set-cookie') ?? ''
      expect(setCookie).toContain('better-auth.session_token')
      const headers = new Headers({ cookie: setCookie.split(';')[0] })
      const session = await auth.api.getSession({ headers })
      expect(session?.user).toMatchObject({ email, role: 'title,midi' })

      // 4. They cannot manage accounts, not even their own role.
      await expect(auth.api.adminUpdateUser({ body: { userId: user.id, data: { role: ['superadmin'] } }, headers })).rejects.toThrow()

      // 5. A blocked account cannot sign in.
      await db.update(users).set({ banned: true }).where(eq(users.id, user.id))
      expect((await signIn()).status).toBe(403)
    } finally {
      // Cascades to sessions + accounts.
      await db.delete(users).where(eq(users.email, email))
    }
    // 30s, not vitest's 5s default: this makes several network round-trips to
    // Neon plus password hashes, and runs slower under full-suite contention.
  }, 30_000)
})
