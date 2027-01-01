import { and, eq, inArray } from 'drizzle-orm'
import { db } from '@/db'
import { projectMembers, projects } from '@/db/schema'
import { projectStatus, createProjectSchema } from '@/db/schemas/projects'
import { authorize } from '@/lib/access/authorize'
import { can } from '@/lib/access/roles'

// GET lists the tournaments the user works in (optional ?status= filter); POST
// creates one (tournaments are authored in-app).
export async function GET(req: Request) {
  const user = await authorize(req, 'member')
  if (user instanceof Response) return user

  const statusParam = new URL(req.url).searchParams.get('status')
  const parsedStatus = statusParam ? projectStatus.safeParse(statusParam) : null
  if (parsedStatus && !parsedStatus.success) {
    return Response.json({ error: 'invalid status' }, { status: 400 })
  }

  return Response.json(await db.select().from(projects).where(and(
    parsedStatus ? eq(projects.status, parsedStatus.data) : undefined,
    can(user.roles, 'admin') ? undefined : inArray(projects.id, db.select({ id: projectMembers.projectId })
      .from(projectMembers).where(eq(projectMembers.userId, user.id))),
  )))
}

export async function POST(req: Request) {
  const user = await authorize(req, 'admin')
  if (user instanceof Response) return user
  const parsed = createProjectSchema.safeParse(await req.json())
  if (!parsed.success) return Response.json(parsed.error.flatten(), { status: 400 })
  const [row] = await db.insert(projects).values(parsed.data).returning()
  return Response.json(row, { status: 201 })
}
