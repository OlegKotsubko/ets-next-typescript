import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { admin } from 'better-auth/plugins'
import { defaultAc } from 'better-auth/plugins/admin/access'
import { db } from '@/db'
import * as schema from '@/db/schema'
import { BLOCKED_MESSAGE } from '@/lib/access/blocked'
import type { Role } from '@/lib/access/roles'

// The Neon HTTP driver has no transaction support (`db.transaction()` throws),
// and better-auth's drizzle adapter wraps its insert-then-read-back in one — so
// sign-up (createUser + createAccount) fails outright. Degrade transactions to a
// sequential passthrough for the auth adapter only, which is exactly what the
// adapter recommends for non-transactional drivers. Safe here: low-concurrency
// admin auth, and the data layer already avoids transactions on this driver.
const authDb: typeof db = new Proxy(db, {
  get(target, prop, receiver) {
    if (prop === 'transaction') {
      return (cb: (tx: typeof db) => unknown) => cb(authDb)
    }
    return Reflect.get(target, prop, receiver)
  },
})

// Everything the plugin can do to accounts, except acting as someone else.
const superadmin = defaultAc.newRole({
  user: ['create', 'list', 'get', 'update', 'set-role', 'ban', 'delete', 'set-password', 'set-email'],
  session: ['list', 'revoke', 'delete'],
})
const nothing = defaultAc.newRole({ user: [], session: [] })

const accounts = admin({
  roles: {
    superadmin, title: nothing, midi: nothing, data: nothing,
  } satisfies Record<Role, unknown>,
  adminRoles: ['superadmin'],
  bannedUserMessage: BLOCKED_MESSAGE,
})

export const auth = betterAuth({
  database: drizzleAdapter(authDb, { provider: 'pg', schema, usePlural: true }),
  emailAndPassword: {
    enabled: true,
    // Keeps POST /api/auth/sign-up/email closed in every deploy: accounts are
    // made by a superadmin (/users), the first one by scripts/create-user.ts.
    disableSignUp: true,
  },
  plugins: [accounts],
  // These are reached only through our /api/users routes, which add the rules
  // they lack; over HTTP they answer 404. Only superadmins change passwords,
  // their own included.
  disabledPaths: [...Object.values(accounts.endpoints).map((e) => e.path), '/change-password'],
  secret: process.env.BETTER_AUTH_SECRET!,
  baseURL: process.env.BETTER_AUTH_URL!,
})
