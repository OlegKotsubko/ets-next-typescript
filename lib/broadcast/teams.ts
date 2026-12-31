import { and, eq, inArray } from 'drizzle-orm'
import { db } from '@/db'
import { teamLogos, teams } from '@/db/schema'
import { onAirLogo } from '@/lib/entities/teams'
import { describeModel } from '@/lib/overlays/catalog'
import { loadLineups } from './lineups'
import type { TeamInfo } from './types'

type FieldError = { field: string; message: string }
export type ResolvedTeams =
  | { ok: true; teams: Record<string, TeamInfo> }
  | { ok: false; field_mapping: FieldError[] }

/** The team id picked in each `team` field of a widget. */
export function teamPicks(model: string, widget: Record<string, unknown>) {
  return describeModel(model)
    .filter((f) => f.input_type === 'team' && typeof widget[f.name] === 'number')
    .map((f) => ({ field: f.name, id: widget[f.name] as number, needsPlayers: f.needs_players ?? false }))
}

// Turns each `team` widget field (a team id) into what the overlay renders —
// the team's name, logo and players in seat order — looked up within this tournament only. An id that
// no longer resolves (deleted, or another tournament's) is a field error, so
// the take is refused the same way an invalid field is.
export async function resolveTeams(
  projectId: number,
  model: string,
  widget: Record<string, unknown>,
): Promise<ResolvedTeams> {
  const picked = teamPicks(model, widget)
  if (!picked.length) return { ok: true, teams: {} }

  const ids = Array.from(new Set(picked.map((p) => p.id)))
  const found = await db.select({ id: teams.id, name: teams.name }).from(teams)
    .where(and(inArray(teams.id, ids), eq(teams.projectId, projectId)))
  const logos = await db.select({ teamId: teamLogos.teamId, photoType: teamLogos.photoType, url: teamLogos.url })
    .from(teamLogos)
    .where(inArray(teamLogos.teamId, ids))

  const byId = new Map(found.map((t) => [t.id, t]))
  const logoOf = (id: number) => onAirLogo(logos.filter((l) => l.teamId === id))

  const missing = picked.filter((p) => !byId.has(p.id))
  if (missing.length) {
    return { ok: false, field_mapping: missing.map((p) => ({ field: p.field, message: 'Team not found — pick it again' })) }
  }
  const lineups = await loadLineups(projectId, ids)
  const empty = picked.filter((p) => p.needsPlayers && !lineups.has(p.id))
  if (empty.length) {
    return {
      ok: false,
      field_mapping: empty.map((p) => ({ field: p.field, message: 'This team has no players — add them in Data → Teams' })),
    }
  }
  const resolved = Object.fromEntries(picked.map((p) => {
    const t = byId.get(p.id)!
    return [p.field, { id: t.id, name: t.name, logo: logoOf(t.id), players: lineups.get(t.id) ?? [] }]
  }))
  return { ok: true, teams: resolved }
}
