import { eq } from 'drizzle-orm'
import { db } from '@/db'
import { projects } from '@/db/schema'
import { authorize } from '@/lib/access/authorize'
import { updateProjectSchema } from '@/db/schemas/projects'

// Single tournament row (used by the rundown editor to resolve overlay packs).
export async function GET(req: Request, { params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params
  const user = await authorize(req, 'member', projectId)
  if (user instanceof Response) return user
  const [row] = await db.select().from(projects).where(eq(projects.id, Number(projectId)))
  if (!row) return new Response('Not found', { status: 404 })
  return Response.json(row)
}

export async function PATCH(req: Request, { params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params
  const user = await authorize(req, 'admin', projectId)
  if (user instanceof Response) return user
  const parsed = updateProjectSchema.safeParse(await req.json())
  if (!parsed.success) return Response.json(parsed.error.flatten(), { status: 400 })
  const [row] = await db.update(projects).set(parsed.data)
    .where(eq(projects.id, Number(projectId))).returning()
  if (!row) return new Response('Not found', { status: 404 })
  return Response.json(row)
}

export async function DELETE(req: Request, { params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params
  const user = await authorize(req, 'admin', projectId)
  if (user instanceof Response) return user
  await db.delete(projects).where(eq(projects.id, Number(projectId)))
  return new Response(null, { status: 200 })
}
