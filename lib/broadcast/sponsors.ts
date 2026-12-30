import { and, eq, inArray } from 'drizzle-orm'
import { db } from '@/db'
import { sponsors } from '@/db/schema'
import { describeModel } from '@/lib/overlays/catalog'
import type { SponsorInfo } from './types'

export type ResolvedSponsors =
  | { ok: true; sponsors: Record<string, SponsorInfo[]> }
  | { ok: false; field_mapping: { field: string; message: string }[] }

/** The sponsor ids picked in each `sponsors` field of a widget. */
export function sponsorPicks(model: string, widget: Record<string, unknown>): { field: string; ids: number[] }[] {
  return describeModel(model)
    .filter((f) => f.input_type === 'sponsors')
    .map((f) => ({ field: f.name, ids: (widget[f.name] ?? []) as number[] }))
    .filter((p) => p.ids.length)
}

// The sponsors counterpart of resolveTeams: ids become names and logos, looked
// up within this tournament only and kept in the picked order. A sponsor that
// is gone refuses the take with a field error.
export async function resolveSponsors(
  projectId: number,
  model: string,
  widget: Record<string, unknown>,
): Promise<ResolvedSponsors> {
  const picks = sponsorPicks(model, widget)
  if (!picks.length) return { ok: true, sponsors: {} }

  const found = await db.select({ id: sponsors.id, name: sponsors.name, logo: sponsors.logoUrl }).from(sponsors)
    .where(and(inArray(sponsors.id, picks.flatMap((p) => p.ids)), eq(sponsors.projectId, projectId)))
  const byId = new Map(found.map((s) => [s.id, s]))

  const missing = picks.filter((p) => p.ids.some((id) => !byId.has(id)))
  if (missing.length) {
    return {
      ok: false,
      field_mapping: missing.map((p) => ({ field: p.field, message: 'A picked sponsor was deleted — remove it' })),
    }
  }
  return { ok: true, sponsors: Object.fromEntries(picks.map((p) => [p.field, p.ids.map((id) => byId.get(id)!)])) }
}
