import { and, asc, count, eq } from 'drizzle-orm'
import { db } from '@/db'
import { midiNotes, rundownOverlays, rundowns } from '@/db/schema'
import { midiNoteSchema } from '@/db/schemas/midi-notes'
import { authorize } from '@/lib/access/authorize'
import { noteTargetError } from '@/lib/midi/noteTarget'

type Params = { params: Promise<{ projectId: string }> }

// Every user has their own list: all midi-notes routes are limited to the
// signed-in user (docs/midi.md).
const ownNotes = (userId: string, projectId: string) => and(
  eq(midiNotes.userId, userId),
  eq(midiNotes.projectId, Number(projectId)),
)

export async function GET(req: Request, { params }: Params) {
  const { projectId } = await params
  const user = await authorize(req, 'midi', projectId)
  if (user instanceof Response) return user
  const rows = await db.select({
    id: midiNotes.id,
    overlayId: midiNotes.overlayId,
    name: midiNotes.name,
    color: midiNotes.color,
    action: midiNotes.action,
    note: midiNotes.note,
    velocity: midiNotes.velocity,
    // The sender is whoever created the title's rundown.
    senderId: rundowns.userId,
  }).from(midiNotes)
    .innerJoin(rundownOverlays, eq(rundownOverlays.id, midiNotes.overlayId))
    .innerJoin(rundowns, eq(rundowns.id, rundownOverlays.rundownId))
    .where(ownNotes(user.id, projectId))
    .orderBy(asc(midiNotes.order), asc(midiNotes.id))
  return Response.json(rows)
}

export async function POST(req: Request, { params }: Params) {
  const { projectId } = await params
  const user = await authorize(req, 'midi', projectId)
  if (user instanceof Response) return user
  const parsed = midiNoteSchema.safeParse(await req.json())
  if (!parsed.success) return Response.json(parsed.error.flatten(), { status: 400 })
  const refused = await noteTargetError(Number(projectId), parsed.data)
  if (refused) return refused
  const [{ total }] = await db.select({ total: count() }).from(midiNotes).where(ownNotes(user.id, projectId))
  const [row] = await db.insert(midiNotes)
    .values({ ...parsed.data, userId: user.id, projectId: Number(projectId), order: total })
    .returning()
  return Response.json(row, { status: 201 })
}
