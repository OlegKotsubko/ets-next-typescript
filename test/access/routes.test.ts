// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { drizzle } from 'drizzle-orm/pg-proxy'
import { can, ROLES, type Area, type Role } from '@/lib/access/roles'

// Walks every API route there is. A new route must be listed here with the area
// that opens it, or as public, or this fails.
const PUBLIC = [/^auth\//, /^broadcast\//]
const RULES: [RegExp, Area | { read: Area; write: Area }][] = [
  [/^users(\/|$)/, 'admin'],
  [/^files$/, 'admin'],
  [/^projects$/, { read: 'member', write: 'admin' }],
  [/^projects\/\[projectId\]$/, { read: 'member', write: 'admin' }],
  [/^projects\/\[projectId\]\/rundowns(\/|$)/, 'rundowns'],
  [/^projects\/\[projectId\]\/(midi-notes|users)(\/|$)/, 'midi'],
  [/^projects\/\[projectId\]\/uploads$/, 'library'],
  [/^projects\/\[projectId\]\/(theme|assets\/upload)(\/|$)/, 'data'],
  [/^projects\/\[projectId\]\/(players|teams|talents|sponsors|videos|assets)(\/|$)/, { read: 'library', write: 'data' }],
]

let role: string | null = null
let assigned = false
vi.mock('@/lib/auth', () => ({
  auth: { api: { getSession: async () => (role === null ? null : { user: { id: 'u1', name: 'U', email: 'u@x', role } }) } },
}))
vi.mock('@/db', () => ({
  db: drizzle(async (sql) => ({ rows: assigned && sql.startsWith('select "user_id" from "project_members"') ? [['u1']] : [] })),
}))

type Handler = (req: Request, ctx: { params: Promise<Record<string, string>> }) => Promise<Response>
// @ts-expect-error Vite's own; its types are not part of the Next.js setup
const modules: Record<string, () => Promise<unknown>> = import.meta.glob('/app/api/**/route.ts')
const routes = (await Promise.all(Object.entries(modules).map(async ([file, load]) => {
  const path = file.slice('/app/api/'.length, -'/route.ts'.length)
  if (PUBLIC.some((p) => p.test(path))) return []
  const handlers = await load() as Record<string, unknown>
  return ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].filter((m) => m in handlers)
    .map((method) => ({ path, method, handler: handlers[method] as Handler }))
}))).flat()

function areaOf(path: string, method: string): Area {
  const rule = RULES.find(([p]) => p.test(path))?.[1]
  if (!rule) throw new Error(`No access rule for ${path}: add one to this test`)
  return typeof rule === 'string' ? rule : rule[method === 'GET' ? 'read' : 'write']
}
/** The status, or 'inside' once the guard let the request through (an empty body or database stops it there). */
async function call({ method, handler }: (typeof routes)[number]): Promise<number | 'inside'> {
  const req = new Request('http://localhost/x', { method, ...(method === 'GET' ? {} : { body: '{}' }) })
  try {
    const { status } = await handler(req, { params: Promise.resolve({ projectId: '3', id: '4', overlayId: '5' }) })
    return status === 401 || status === 403 ? status : 'inside'
  } catch {
    return 'inside'
  }
}

describe('access to every API route', () => {
  beforeEach(() => { role = null; assigned = false })

  it('covers the routes there are', () => {
    expect(routes.length).toBeGreaterThan(40)
  })
  it.each(routes)('$method $path needs a session', async (route) => {
    expect(await call(route)).toBe(401)
  })
  it.each(routes)('$method $path opens for the right roles only', async (route) => {
    const area = areaOf(route.path, route.method)
    assigned = true
    const allowed: Role[] = []
    for (const r of ROLES) {
      role = r
      if (await call(route) === 'inside') allowed.push(r)
    }
    expect(allowed).toEqual(ROLES.filter((r) => can([r], area)))
    role = 'user' // better-auth's own default: opens nothing
    expect(await call(route)).toBe(403)
  })
  it.each(routes.filter((r) => r.path.startsWith('projects/')))('$method $path is closed outside assigned tournaments', async (route) => {
    role = 'title,midi,data'
    expect(await call(route)).toBe(403)
    role = 'superadmin'
    expect(await call(route)).toBe('inside')
  })
})
