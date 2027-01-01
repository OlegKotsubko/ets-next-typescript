import { asc, eq } from 'drizzle-orm'
import { db } from '@/db'
import { rundownOverlays } from '@/db/schema'
import { createRundownOverlaySchema } from '@/db/schemas/rundown-overlays'
import { defaultWidget, getCatalogEntry } from '@/lib/overlays/catalog'
import { authorize } from '@/lib/access/authorize'
import { findRundown } from '@/lib/access/rundown'

// [id] = rundownId. Overlay config is derived from the registry (category/
// template/preview/default widget); the body only carries operator choices.
export async function GET(req: Request, { params }: { params: Promise<{ projectId: string; id: string }> }) {
  const { projectId, id } = await params
  const user = await authorize(req, 'rundowns', projectId)
  if (user instanceof Response) return user
  if (!await findRundown(user, projectId, id)) return Response.json({ error: 'Rundown not found' }, { status: 404 })
  const rows = await db.select().from(rundownOverlays)
    .where(eq(rundownOverlays.rundownId, Number(id)))
    .orderBy(asc(rundownOverlays.order))
  return Response.json(rows)
}

export async function POST(req: Request, { params }: { params: Promise<{ projectId: string; id: string }> }) {
  const { projectId, id } = await params
  const user = await authorize(req, 'rundowns', projectId)
  if (user instanceof Response) return user
  const parsed = createRundownOverlaySchema.safeParse(await req.json())
  if (!parsed.success) return Response.json(parsed.error.flatten(), { status: 400 })
  const entry = getCatalogEntry(parsed.data.model)
  if (!entry) return Response.json({ error: `Unknown overlay model "${parsed.data.model}"` }, { status: 400 })

  if (!await findRundown(user, projectId, id)) return Response.json({ error: 'Rundown not found' }, { status: 404 })

  const rundownId = Number(id)
  const existing = await db.select({ id: rundownOverlays.id }).from(rundownOverlays)
    .where(eq(rundownOverlays.rundownId, rundownId))
  // Declared defaults, not model.parse({}): a HUD's required teams are
  // empty until the operator picks them on the controller.
  const widget = defaultWidget(entry.model)

  const [row] = await db.insert(rundownOverlays).values({
    ...parsed.data, // the form's settings, stingers and backgrounds included
    rundownId,
    projectId: Number(projectId),
    model: entry.model,
    category: entry.category,
    template: entry.template,
    widgetName: parsed.data.widgetName ?? entry.widgetName,
    previewImg: entry.preview?.default ?? null,
    isFullscreen: parsed.data.isFullscreen ?? entry.isFullscreen,
    order: existing.length,
    data: { widget },
  }).returning()
  return Response.json(row, { status: 201 })
}
