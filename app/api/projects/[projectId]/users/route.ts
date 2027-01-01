import { asc, eq } from 'drizzle-orm'
import { db } from '@/db'
import { projectMembers, users } from '@/db/schema'
import { authorize } from '@/lib/access/authorize'
import { can, parseRoles } from '@/lib/access/roles'

// Whom a MIDI page can follow: people who can run titles in this tournament.
export async function GET(req: Request, { params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params
  const user = await authorize(req, 'midi', projectId)
  if (user instanceof Response) return user
  const [everyone, members] = await Promise.all([
    db.select({ id: users.id, name: users.name, role: users.role }).from(users).orderBy(asc(users.name)),
    db.select({ userId: projectMembers.userId }).from(projectMembers)
      .where(eq(projectMembers.projectId, Number(projectId))),
  ])
  const assigned = new Set(members.map((m) => m.userId))
  return Response.json(everyone
    .filter(({ id, role }) => {
      const roles = parseRoles(role)
      return can(roles, 'admin') || (can(roles, 'rundowns') && assigned.has(id))
    })
    .map(({ id, name }) => ({ id, name })))
}
