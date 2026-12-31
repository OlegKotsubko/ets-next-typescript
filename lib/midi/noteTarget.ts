import { and, eq } from 'drizzle-orm'
import { db } from '@/db'
import { rundownOverlays } from '@/db/schema'
import type { MidiNoteInput } from '@/db/schemas/midi-notes'
import { midiActions } from './actions'

/** Why a note cannot be tied to this title and action, or null when it can. */
export async function noteTargetError(projectId: number, input: MidiNoteInput): Promise<Response | null> {
  const [overlay] = await db.select({ model: rundownOverlays.model }).from(rundownOverlays)
    .where(and(eq(rundownOverlays.id, input.overlayId), eq(rundownOverlays.projectId, projectId)))
  if (!overlay) return Response.json({ error: 'This title is not in this tournament' }, { status: 400 })
  if (!midiActions(overlay.model).includes(input.action)) {
    return Response.json({ error: `This title has no action "${input.action}"` }, { status: 400 })
  }
  return null
}
