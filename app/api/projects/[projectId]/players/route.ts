import { asc, eq, inArray } from 'drizzle-orm'
import { db } from '@/db'
import { players, playerPhotos } from '@/db/schema'
import { createPlayerSchema } from '@/db/schemas/players'
import { authorize } from '@/lib/access/authorize'

// Players carry a child photos table, so they use bespoke handlers (the generic
// factory only writes the parent row). Child writes are sequential — the
// neon-http driver has no interactive transactions.
export async function GET(req: Request, { params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params
  const user = await authorize(req, 'library', projectId)
  if (user instanceof Response) return user
  const rows = await db.select().from(players)
    .where(eq(players.projectId, Number(projectId))).orderBy(asc(players.id))
  // The edit dialog is seeded from this list, so each player carries its
  // photos (else it reopens empty, and saving would wipe them).
  const ids = rows.map((p) => p.id)
  const photos = ids.length
    ? await db.select().from(playerPhotos).where(inArray(playerPhotos.playerId, ids))
    : []
  return Response.json(rows.map((p) => ({
    ...p,
    photos: photos.filter((ph) => ph.playerId === p.id).map(({ photoType, url }) => ({ photoType, url })),
  })))
}

export async function POST(req: Request, { params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params
  const user = await authorize(req, 'data', projectId)
  if (user instanceof Response) return user
  const parsed = createPlayerSchema.safeParse(await req.json())
  if (!parsed.success) return Response.json(parsed.error.flatten(), { status: 400 })
  const { photos, ...fields } = parsed.data
  const [row] = await db.insert(players).values({ ...fields, projectId: Number(projectId) }).returning()
  if (photos?.length) {
    await db.insert(playerPhotos).values(photos.map((p) => ({ ...p, playerId: row.id })))
  }
  return Response.json(row, { status: 201 })
}
