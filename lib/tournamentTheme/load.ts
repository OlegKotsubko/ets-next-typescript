import { asc, eq } from 'drizzle-orm'
import { db } from '@/db'
import { rundowns, themeFonts, themes } from '@/db/schema'
import type { TournamentTheme } from './types'

/** A tournament's theme; empty when nothing has been saved yet. */
export async function getTournamentTheme(projectId: number): Promise<TournamentTheme> {
  const [[theme], fonts] = await Promise.all([
    db.select().from(themes).where(eq(themes.projectId, projectId)),
    db.select().from(themeFonts).where(eq(themeFonts.projectId, projectId)).orderBy(asc(themeFonts.name)),
  ])
  return {
    css: theme?.css ?? '',
    fonts: fonts.map(({ id, name, url, sizeBytes }) => ({ id, name, url, sizeBytes })),
  }
}

/** The theme of the tournament a broadcast page belongs to; null for an unknown rundown. */
export async function getRundownTheme(rundownUuid: string): Promise<TournamentTheme | null> {
  const [rundown] = await db.select().from(rundowns).where(eq(rundowns.uuid, rundownUuid))
  return rundown ? getTournamentTheme(rundown.projectId) : null
}
