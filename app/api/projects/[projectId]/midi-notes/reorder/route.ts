import { and, eq } from 'drizzle-orm'
import { db } from '@/db'
import { midiNotes } from '@/db/schema'
import { reorderSchema } from '@/db/schemas/rundown-overlays'
import { authorize } from '@/lib/access/authorize'

export async function POST(req: Request, { params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params
  const user = await authorize(req, 'midi', projectId)
  if (user instanceof Response) return user
  const parsed = reorderSchema.safeParse(await req.json())
  if (!parsed.success) return Response.json(parsed.error.flatten(), { status: 400 })
  // Sequential (neon-http has no transactions).
  for (const [order, id] of parsed.data.orderedIds.entries()) {
    await db.update(midiNotes).set({ order }).where(and(
      eq(midiNotes.id, id),
      eq(midiNotes.userId, user.id),
      eq(midiNotes.projectId, Number(projectId)),
    ))
  }
  return new Response(null, { status: 204 })
}
