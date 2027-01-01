import { asc } from 'drizzle-orm'
import { db } from '@/db'
import { rundowns } from '@/db/schema'
import { authorize } from '@/lib/access/authorize'
import { ownRundowns } from '@/lib/access/rundown'
import { createRundownSchema } from '@/db/schemas/rundowns'

// A rundown belongs to whoever creates it, so several people can work
// in one tournament without touching each other's show.
export async function GET(req: Request, { params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params
  const user = await authorize(req, 'rundowns', projectId)
  if (user instanceof Response) return user
  const rows = await db.select().from(rundowns)
    .where(ownRundowns(user, projectId))
    .orderBy(asc(rundowns.id))
  return Response.json(rows)
}

export async function POST(req: Request, { params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params
  const user = await authorize(req, 'rundowns', projectId)
  if (user instanceof Response) return user
  const parsed = createRundownSchema.safeParse(await req.json())
  if (!parsed.success) return Response.json(parsed.error.flatten(), { status: 400 })
  const [row] = await db.insert(rundowns)
    .values({ ...parsed.data, projectId: Number(projectId), userId: user.id })
    .returning()
  return Response.json(row, { status: 201 })
}
