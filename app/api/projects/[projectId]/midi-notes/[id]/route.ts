import { and, eq } from 'drizzle-orm'
import { db } from '@/db'
import { midiNotes } from '@/db/schema'
import { midiNoteSchema } from '@/db/schemas/midi-notes'
import { authorize } from '@/lib/access/authorize'
import { noteTargetError } from '@/lib/midi/noteTarget'

type Params = { params: Promise<{ projectId: string; id: string }> }

const ownNote = (userId: string, projectId: string, id: string) => and(
  eq(midiNotes.id, Number(id)),
  eq(midiNotes.userId, userId),
  eq(midiNotes.projectId, Number(projectId)),
)

// Takes the whole note, not a part of it: whether an action is allowed depends
// on the title it goes with.
export async function PATCH(req: Request, { params }: Params) {
  const { projectId, id } = await params
  const user = await authorize(req, 'midi', projectId)
  if (user instanceof Response) return user
  const parsed = midiNoteSchema.safeParse(await req.json())
  if (!parsed.success) return Response.json(parsed.error.flatten(), { status: 400 })
  const refused = await noteTargetError(Number(projectId), parsed.data)
  if (refused) return refused
  const [row] = await db.update(midiNotes).set({ ...parsed.data, updatedAt: new Date() })
    .where(ownNote(user.id, projectId, id)).returning()
  if (!row) return new Response('Not found', { status: 404 })
  return Response.json(row)
}

export async function DELETE(req: Request, { params }: Params) {
  const { projectId, id } = await params
  const user = await authorize(req, 'midi', projectId)
  if (user instanceof Response) return user
  const [row] = await db.delete(midiNotes).where(ownNote(user.id, projectId, id)).returning()
  if (!row) return new Response('Not found', { status: 404 })
  return new Response(null, { status: 204 })
}
