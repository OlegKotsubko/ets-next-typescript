# Authentication

ETS logs operators in with **email + password**, returning a **session cookie** (there are no JWTs on the client — the cookie carries the session). The monolith implements this with **better-auth**'s built-in `emailAndPassword` provider. *(The etalon identifies operators by `username`; the monolith uses email and has no username plugin.)* There is no public sign-up: a superadmin adds accounts on `/users`; the very first one is made with `scripts/create-user.ts`.

**Guest users — not built yet.** In the etalon, a user flagged `is_guest` with an assigned `rundown` is a restricted operator who lands **straight on that rundown's `/controller`**, with the workspace nav/logo hidden. The monolith has no `is_guest` column, no `GET /api/users/me`, and no guest redirect; this is roadmap work.

> **There is no `better-auth-next` package on npm.** Everything comes from `better-auth` itself via subpath exports: `better-auth/next-js` (route handler), `better-auth/react` (client), `better-auth/cookies` (`getSessionCookie`), `better-auth/adapters/drizzle` (adapter).

## Roles and access

Roles add up, and count in every tournament the person is assigned to. The rules live in `lib/access/roles.ts`:

| | superadmin | title | midi | data |
|---|---|---|---|---|
| Users and all passwords; File Management; tournaments: create, settings, delete | ✓ | | | |
| Rundowns and controller | ✓ | ✓ | | |
| MIDI page | ✓ | | ✓ | |
| Data (entities, media, theme) | ✓ | | | ✓ |
| Reading entities and uploading a tournament's files (title forms need both) | ✓ | ✓ | | ✓ |
| Tournaments | all | assigned | assigned | assigned |

- **Stored** in `users.role` (comma-separated, the format of better-auth's admin plugin) and `project_members` (assignments). Read from the database on every request, so a change applies at once. An open MIDI stream is the exception: it runs until the page disconnects.
- **Routes:** every signed-in route starts with `authorize(req, area, projectId)` from `lib/access/authorize.ts`: 401 without a session (saying whether the account was blocked), 403 without the role or the tournament. `createCrudHandlers` does it itself. `test/access/routes.test.ts` walks all routes and fails for one that has no rule.
- **Ids from the address are not enough.** A rundown must belong to that tournament **and to the person** (everyone, superadmins included, works only with rundowns they created), and an overlay to that rundown: use `findRundown` / `findOverlay` from `lib/access/rundown.ts`, or filter by `project_id`. Otherwise an operator could reach another tournament through their own.
- **Pages:** layouts call `mayOpen(area, projectId)` (`lib/access/page.ts`) and render `<NoAccess />`. In client components `useCan()` disables the Data / Overlays / MIDI tabs and tiles the person cannot open, and hides other controls; that is a courtesy, not protection.

### Managing users

`/users` (account menu → Users, superadmins only): name, email, roles, tournaments, password, block, delete. No email is sent; the superadmin passes the password on. **Only superadmins change passwords**: other people's here, their own in the account menu, which signs out their other devices. A new password set by a superadmin, or a block, signs the person out everywhere. A page a blocked person still has open says so on the next press (`lib/access/blocked.ts`; after a server restart it says "signed out"). Blocking also takes everything in their rundowns off preview and air, as nobody else could hide it; unblocking does not put it back. From the moment of a block or a deletion, `publish()` drops whatever that user sends except hiding, including a press already under way (`setBlocked` in `lib/broadcast/bus.ts`).

- You cannot block, delete or demote yourself, so a superadmin always remains.
- Names are required and cannot be an email: other operators see them (the MIDI sender list).
- Deleting an account deletes its rundowns in every tournament, their templates and files (`deleteRundowns` in `lib/access/rundown.ts`), and its MIDI notes; whatever it has on preview or air is taken off, as nobody else could hide it. Other people's MIDI notes for those templates go too. Blocking deletes nothing.
- The admin plugin's own endpoints (`/api/auth/admin/*`) and `/api/auth/change-password` answer 404. Only `/api/users` uses the plugin, on the server, because it adds the rules above.

## Environment variables

```env
BETTER_AUTH_SECRET="<32-byte hex string>"          # openssl rand -hex 32
BETTER_AUTH_URL="http://localhost:3000"            # dev
# BETTER_AUTH_URL="https://ets.your-domain.tv"     # production
DATABASE_URL="postgresql://..."
```

`BETTER_AUTH_URL` must match the public origin the browser sees (your server's domain) — otherwise login cookies are dropped. On the server it lives in the systemd env file. See [deployment.md](./deployment.md#2-environment-variables).

## Server setup

`lib/auth.ts` exports the one `auth` instance: Drizzle adapter, email + password with sign-up closed (`disableSignUp`), and the **admin plugin** for roles, blocking and passwords.

`usePlural: true` is what maps better-auth's singular model names onto the plural tables hand-written in `db/schema.ts` (`users`, `sessions`, `accounts`, `verifications`).

> **Caveat: the Neon HTTP driver has no transactions.** `@neondatabase/serverless`'s HTTP driver throws `No transactions support in neon-http driver` when `db.transaction()` is called, and better-auth's drizzle adapter wraps its insert-then-read-back in a transaction — so sign-up (and any create) fails until transactions are neutralized. The adapter documents a `transaction: false` config for exactly this, but on this driver `.transaction` **throws** rather than degrading, so we wrap `db` in a Proxy whose `.transaction(cb)` runs `cb` sequentially (no `BEGIN`/`COMMIT`). Safe for low-concurrency admin auth; the entity data layer already avoids transactions on this driver for the same reason (composite player/team writes are sequential). A transactional driver (node-postgres, or Neon's WebSocket `Pool`) would remove the need for the Proxy.

```ts
// app/api/auth/[...all]/route.ts
import { auth } from '@/lib/auth'
import { toNextJsHandler } from 'better-auth/next-js'

export const { GET, POST } = toNextJsHandler(auth)
```

## Client setup

```ts
// lib/auth-client.ts
import { createAuthClient } from 'better-auth/react'

// No baseURL: same-origin — the client is always served by the app itself.
export const authClient = createAuthClient()
export const { signIn, signOut, useSession } = authClient
```

## The login page

`/login` is the only public page in the admin surface. Per [tech-stack.md](./tech-stack.md), every admin form is **React Hook Form + `zodResolver`** — the login form is no exception.

```ts
// app/(admin)/login/schema.ts
import { z } from 'zod'

export const loginSchema = z.object({
  email: z.string().email('Enter a valid email'),
  password: z.string().min(8, 'At least 8 characters'),
})

export type LoginInput = z.infer<typeof loginSchema>
```

`app/(admin)/login/LoginForm.tsx` wires that schema into `useForm({ resolver: zodResolver(loginSchema) })`, renders MUI `TextField`s with `helperText={errors.<field>?.message}`, and submits through `signIn.email(values)`. A returned `result.error` is surfaced in an `Alert`; success routes to `/projects`. `app/(admin)/login/page.tsx` redirects an already-signed-in visitor straight to `/projects`.

The layout is a centered card on a dark background: the D\TS wordmark, Email + Password fields, full-width "Sign in" button.

## Protecting admin routes

Next.js 16 renamed `middleware.ts` to **`proxy.ts`** (named export `proxy`, same `config.matcher` semantics). **Next 15.x silently ignores `proxy.ts`**, which is why the app is pinned to `next@^16`.

The decision logic is factored into a pure, unit-testable helper:

```ts
// lib/auth-guard.ts
const PROTECTED_PREFIXES = ['/projects', '/users', '/api/projects', '/api/files', '/api/users']

export type GuardDecision = 'allow' | 'redirect-login' | 'unauthorized'

// Optimistic check: proxy only sees whether the session cookie EXISTS.
// Real validation is lib/access (authorize / mayOpen) in every protected
// page / route handler.
export function guardRequest(pathname: string, hasSessionCookie: boolean): GuardDecision {
  const isProtected = PROTECTED_PREFIXES.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  )
  if (!isProtected || hasSessionCookie) return 'allow'
  return pathname.startsWith('/api/') ? 'unauthorized' : 'redirect-login'
}
```

```ts
// proxy.ts
import { NextResponse, type NextRequest } from 'next/server'
import { getSessionCookie } from 'better-auth/cookies'
import { guardRequest } from '@/lib/auth-guard'

export function proxy(req: NextRequest) {
  const decision = guardRequest(req.nextUrl.pathname, Boolean(getSessionCookie(req)))
  if (decision === 'unauthorized') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  if (decision === 'redirect-login') {
    const url = req.nextUrl.clone()
    url.pathname = '/login'
    return NextResponse.redirect(url)
  }
  return NextResponse.next()
}

export const config = {
  matcher: ['/projects/:path*', '/users/:path*', '/api/projects/:path*', '/api/files/:path*', '/api/users/:path*'],
}
```

Note the asymmetry: **API paths get `401`, pages get a redirect.** A fetch shouldn't receive an HTML login page.

> **The cookie check is optimistic** — it proves a cookie is *present*, not that it's *valid*. Every protected page and route handler must check for itself, see [Roles and access](#roles-and-access).

> **`/preview/*` and `/air/*` are intentionally public.** Anyone with the URL can render the graphics (OBS does not authenticate). Treat rundown IDs as unguessable tokens (UUIDs) rather than secrets. The matcher deliberately leaves them out — `/api/auth/*` and `/api/broadcast/*` must stay open.

## Reading the user in server code

In a route handler `authorize()` returns the user or the response to send. In a page or layout `pageUser()` returns the user or goes to `/login`. The `/projects` and `/users` layouts use it through `components/admin/access/SignedIn.tsx`, which also renders the app header.

## Logout

The account menu at the right of the app header has **Log out**. It reloads the page, so the next person on that computer does not see what the previous one had loaded.

## Bootstrapping the first user

On a new database, create the first superadmin; add everyone else on `/users`:

```bash
npx tsx scripts/create-user.ts you@example.com 'a-strong-password' "Your Name"
```

Accounts that existed before roles (migration 0016) became superadmins.

## Troubleshooting

- **Login succeeds in the network tab but `/projects` redirects back to `/login`** — `BETTER_AUTH_URL` doesn't match the origin. Cookies are dropped because the cookie domain doesn't match.
- **`BETTER_AUTH_SECRET` errors in production but works locally** — the variable isn't in the server's env file (`/etc/ets/ets.env`), or the service wasn't restarted after adding it. Set it and `sudo systemctl restart ets`.
- **Sign-up returns 4xx / `SIGNUP_DISABLED`** — working as designed (`disableSignUp`). Add the account on `/users`.
- **`create-user.ts` fails with `No transactions support in neon-http driver`** — the Neon HTTP driver can't run transactions and better-auth wraps sign-up in one. Fixed by the `authDb` transaction-passthrough Proxy in `lib/auth.ts` (see [Server setup](#server-setup)); ensure it's in place, or switch to a transactional driver.
- **`proxy.ts` never runs** — you're on Next 15.x, which silently ignores it. The app requires `next@^16`.
- **Top-level await fails in a script** — the repo has no `"type": "module"`, so tsx emits CJS. Wrap in an async `main()`.
