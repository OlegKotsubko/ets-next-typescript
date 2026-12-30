import { db } from '@/db'
import { themes } from '@/db/schema'
import { saveThemeSchema } from '@/db/schemas/themes'
import { requireSession } from '@/lib/crud/requireSession'
import { getTournamentTheme } from '@/lib/tournamentTheme/load'

type Context = { params: Promise<{ projectId: string }> }

// One theme per tournament: its CSS and its fonts. Fonts are added and deleted
// under ./fonts, on their own, so saving the CSS never touches them.
export async function GET(req: Request, { params }: Context) {
  const unauthorized = await requireSession(req)
  if (unauthorized) return unauthorized
  const { projectId } = await params
  return Response.json(await getTournamentTheme(Number(projectId)))
}

export async function PUT(req: Request, { params }: Context) {
  const unauthorized = await requireSession(req)
  if (unauthorized) return unauthorized
  const { projectId } = await params
  const parsed = saveThemeSchema.safeParse(await req.json())
  if (!parsed.success) return Response.json({ error: parsed.error.issues[0].message }, { status: 400 })
  const { css } = parsed.data
  await db.insert(themes).values({ projectId: Number(projectId), css })
    .onConflictDoUpdate({ target: themes.projectId, set: { css, updatedAt: new Date() } })
  return Response.json({ css })
}
