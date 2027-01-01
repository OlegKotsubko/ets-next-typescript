import { rundowns } from '@/db/schema'
import { authorize } from '@/lib/access/authorize'
import { findRundown } from '@/lib/access/rundown'
import { createRundownSchema, updateRundownSchema } from '@/db/schemas/rundowns'
import { createCrudHandlers } from '@/lib/crud/createCrudHandlers'

export async function GET(
  req: Request,
  { params }: { params: Promise<{ projectId: string; id: string }> },
) {
  const { projectId, id } = await params
  const user = await authorize(req, 'rundowns', projectId)
  if (user instanceof Response) return user
  const row = await findRundown(user, projectId, id)
  if (!row) return new Response('Not found', { status: 404 })
  return Response.json(row)
}

export const { PATCH, DELETE } = createCrudHandlers({
  table: rundowns,
  createSchema: createRundownSchema,
  updateSchema: updateRundownSchema,
  access: { read: 'rundowns', write: 'rundowns' },
  owner: rundowns.userId,
})
