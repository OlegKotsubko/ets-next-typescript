import { and, eq } from 'drizzle-orm'
import { db } from '@/db'
import { rundownOverlays } from '@/db/schema'
import { reorderSchema } from '@/db/schemas/rundown-overlays'
import { authorize } from '@/lib/access/authorize'
import { findRundown } from '@/lib/access/rundown'

export async function POST(req: Request, { params }: { params: Promise<{ projectId: string; id: string }> }) {
  const { projectId, id } = await params
  const user = await authorize(req, 'rundowns', projectId)
  if (user instanceof Response) return user
  if (!await findRundown(user, projectId, id)) return Response.json({ error: 'Rundown not found' }, { status: 404 })
  const parsed = reorderSchema.safeParse(await req.json())
  if (!parsed.success) return Response.json(parsed.error.flatten(), { status: 400 })
  const rundownId = Number(id)
  // Sequential (neon-http has no transactions).
  for (let i = 0; i < parsed.data.orderedIds.length; i += 1) {
    await db.update(rundownOverlays).set({ order: i })
      .where(and(eq(rundownOverlays.id, parsed.data.orderedIds[i]), eq(rundownOverlays.rundownId, rundownId)))
  }
  return new Response(null, { status: 204 })
}
