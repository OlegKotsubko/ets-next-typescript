import { and, eq } from 'drizzle-orm'
import { db } from '@/db'
import { midiNotes } from '@/db/schema'
import { reorderSchema } from '@/db/schemas/rundown-overlays'
import { sessionUser } from '@/lib/crud/sessionUser'

export async function POST(req: Request, { params }: { params: Promise<{ projectId: string }> }) {
  const user = await sessionUser(req)
  if (user instanceof Response) return user
  const { projectId } = await params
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
