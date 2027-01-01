import { and, eq } from 'drizzle-orm'
import { db } from '@/db'
import { themeFonts } from '@/db/schema'
import { authorize } from '@/lib/access/authorize'
import { storageFailure } from '@/lib/assets/upload'
import { putObject } from '@/lib/storage'
import { deleteUnreferencedMedia } from '@/lib/storage/cleanup'
import {
  fontExtension, fontFileName, fontMimeType, MAX_FONT_BYTES, validateFont,
} from '@/lib/tournamentTheme/files'

// Adds a font to the tournament's theme. The CSS refers to fonts by file name,
// so a second file with the same name replaces the first.
export async function POST(req: Request, { params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params
  const user = await authorize(req, 'data', projectId)
  if (user instanceof Response) return user

  const file = (await req.formData()).get('file')
  if (!(file instanceof File)) return Response.json({ error: 'file is required' }, { status: 400 })
  const name = fontFileName(file.name)
  // One byte past the limit is enough to refuse it without reading the rest.
  const bytes = new Uint8Array(await file.slice(0, MAX_FONT_BYTES + 1).arrayBuffer())
  const invalid = validateFont(name, bytes)
  if (invalid) return Response.json({ error: invalid }, { status: 400 })

  const pid = Number(projectId)
  let stored: { url: string; sizeBytes: number }
  try {
    const key = `${pid}/fonts/${crypto.randomUUID()}.${fontExtension(name)}`
    stored = await putObject(key, bytes.buffer, fontMimeType(name))
  } catch (err) {
    return storageFailure(err)
  }

  const [previous] = await db.select().from(themeFonts)
    .where(and(eq(themeFonts.projectId, pid), eq(themeFonts.name, name)))
  const [row] = await db.insert(themeFonts).values({ projectId: pid, name, ...stored })
    .onConflictDoUpdate({ target: [themeFonts.projectId, themeFonts.name], set: stored })
    .returning()
  if (previous) await deleteUnreferencedMedia(Number(projectId), [previous.url])
  return Response.json({ id: row.id, name: row.name, url: row.url, sizeBytes: row.sizeBytes }, { status: 201 })
}
