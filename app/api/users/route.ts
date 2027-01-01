import { asc } from 'drizzle-orm'
import { db } from '@/db'
import { projectMembers, users } from '@/db/schema'
import { createUserSchema } from '@/db/schemas/users'
import { authorize } from '@/lib/access/authorize'
import { parseRoles } from '@/lib/access/roles'
import { refusable, setTournaments } from '@/lib/access/users'
import { auth } from '@/lib/auth'

// User management, superadmins only (docs/auth.md).
export async function GET(req: Request) {
  const me = await authorize(req, 'admin')
  if (me instanceof Response) return me
  const [rows, members] = await Promise.all([
    db.select({
      id: users.id, name: users.name, email: users.email, role: users.role, banned: users.banned,
    }).from(users).orderBy(asc(users.name)),
    db.select().from(projectMembers),
  ])
  return Response.json(rows.map(({ role, banned, ...u }) => ({
    ...u,
    roles: parseRoles(role),
    blocked: Boolean(banned),
    projectIds: members.filter((m) => m.userId === u.id).map((m) => m.projectId),
  })))
}

export async function POST(req: Request) {
  const me = await authorize(req, 'admin')
  if (me instanceof Response) return me
  const parsed = createUserSchema.safeParse(await req.json())
  if (!parsed.success) return Response.json(parsed.error.flatten(), { status: 400 })
  const { roles, projectIds, ...account } = parsed.data
  const created = await refusable(() => auth.api.createUser({
    body: { ...account, role: roles }, headers: req.headers,
  }))
  if (created instanceof Response) return created
  await setTournaments(created.user.id, projectIds)
  return Response.json({ id: created.user.id }, { status: 201 })
}
