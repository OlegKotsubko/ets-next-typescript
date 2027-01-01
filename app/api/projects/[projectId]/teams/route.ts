import { asc, eq, inArray } from 'drizzle-orm'
import { db } from '@/db'
import { teams, teamLogos, teamPlayers } from '@/db/schema'
import { createTeamSchema } from '@/db/schemas/teams'
import { authorize } from '@/lib/access/authorize'
import { rosterRows } from '@/lib/entities/teams'

// Teams fan out to two child tables (team_logos, team_players), so they use
// bespoke handlers. Child writes are sequential (no neon-http transactions).
export async function GET(req: Request, { params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params
  const user = await authorize(req, 'library', projectId)
  if (user instanceof Response) return user
  const rows = await db.select().from(teams)
    .where(eq(teams.projectId, Number(projectId))).orderBy(asc(teams.id))
  // The edit dialog is seeded from this list, so each team carries its child
  // rows. Without them it reopens with an empty roster — and saving that would
  // replace the stored roster (PATCH rewrites a child list wholesale).
  const ids = rows.map((t) => t.id)
  const [logos, roster] = ids.length
    ? await Promise.all([
      db.select().from(teamLogos).where(inArray(teamLogos.teamId, ids)),
      db.select().from(teamPlayers).where(inArray(teamPlayers.teamId, ids))
        .orderBy(asc(teamPlayers.seat), asc(teamPlayers.id)),
    ])
    : [[], []]
  return Response.json(rows.map((t) => ({
    ...t,
    logos: logos.filter((l) => l.teamId === t.id).map(({ photoType, url }) => ({ photoType, url })),
    roster: roster.filter((r) => r.teamId === t.id)
      .map(({ playerId, isCaptain, isStandIn }) => ({ playerId, isCaptain, isStandIn })),
  })))
}

export async function POST(req: Request, { params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params
  const user = await authorize(req, 'data', projectId)
  if (user instanceof Response) return user
  const parsed = createTeamSchema.safeParse(await req.json())
  if (!parsed.success) return Response.json(parsed.error.flatten(), { status: 400 })
  const { logos, roster, ...fields } = parsed.data
  const [row] = await db.insert(teams).values({ ...fields, projectId: Number(projectId) }).returning()
  if (logos?.length) {
    await db.insert(teamLogos).values(logos.map((l) => ({ ...l, teamId: row.id })))
  }
  if (roster?.length) {
    await db.insert(teamPlayers).values(rosterRows(row.id, roster))
  }
  return Response.json(row, { status: 201 })
}
