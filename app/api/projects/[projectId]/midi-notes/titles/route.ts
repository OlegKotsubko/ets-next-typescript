import { and, asc, eq } from 'drizzle-orm'
import { db } from '@/db'
import { rundownOverlays, rundowns } from '@/db/schema'
import { requireSession } from '@/lib/crud/requireSession'

// The titles a note can be tied to: those in the rundowns `?sender=` created in
// this tournament.
export async function GET(req: Request, { params }: { params: Promise<{ projectId: string }> }) {
  const unauthorized = await requireSession(req)
  if (unauthorized) return unauthorized
  const { projectId } = await params
  const sender = new URL(req.url).searchParams.get('sender')
  if (!sender) return Response.json({ error: 'sender is required' }, { status: 400 })
  const rows = await db.select({
    id: rundownOverlays.id,
    model: rundownOverlays.model,
    rundown: rundowns.name,
    title: rundownOverlays.widgetName,
  }).from(rundownOverlays)
    .innerJoin(rundowns, eq(rundowns.id, rundownOverlays.rundownId))
    .where(and(eq(rundowns.userId, sender), eq(rundowns.projectId, Number(projectId))))
    .orderBy(asc(rundowns.id), asc(rundownOverlays.order))
  return Response.json(rows.map(({ id, model, rundown, title }) => ({ id, model, label: `${rundown} - ${title}` })))
}
