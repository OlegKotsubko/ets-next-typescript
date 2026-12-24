import type { rundownOverlays } from '@/db/schema'
import { getOverlayModel } from '@/lib/overlays/catalog'
import { toOverlayPayload } from './payload'
import { resolveTeams } from './teams'
import type { OverlayPayload } from './types'

type OverlayRow = typeof rundownOverlays.$inferSelect
type FieldError = { field: string; message: string }

export type Take =
  | { ok: true; payload: OverlayPayload; widget: Record<string, unknown> }
  | { ok: false; response: Response }

const refuse = (field_mapping: FieldError[]): Take => ({
  ok: false,
  response: Response.json({ error: { field_mapping } }, { status: 400 }),
})

// Builds what a preview/air take publishes. The widget (the operator's edit,
// or the stored row when none is sent) must pass the overlay's model, and its
// team fields must resolve to teams of this tournament; otherwise the take is
// refused with field errors for the controller card — a HUD with no
// teams never reaches the canvas.
export async function prepareTake(projectId: number, overlay: OverlayRow, edited?: Record<string, unknown>): Promise<Take> {
  let widget = edited ?? overlay.data?.widget ?? {}
  const schema = getOverlayModel(overlay.model)
  if (schema) {
    const parsed = schema.safeParse(widget)
    if (!parsed.success) {
      return refuse(parsed.error.issues.map((i) => ({ field: String(i.path[0] ?? ''), message: i.message })))
    }
    widget = parsed.data as Record<string, unknown>
  }
  const resolved = await resolveTeams(projectId, overlay.model, widget)
  if (!resolved.ok) return refuse(resolved.field_mapping)

  const payload = toOverlayPayload(overlay)
  // Keep the rest of data (the template background) — only the widget is edited.
  payload.data = {
    ...payload.data,
    widget,
    ...(Object.keys(resolved.teams).length ? { teams: resolved.teams } : {}),
  }
  return { ok: true, payload, widget }
}
