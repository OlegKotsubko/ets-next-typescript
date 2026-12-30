import { and, eq } from 'drizzle-orm'
import { db } from '@/db'
import { themeFonts } from '@/db/schema'
import { requireSession } from '@/lib/crud/requireSession'
import { deleteUnreferencedMedia } from '@/lib/storage/cleanup'

export async function DELETE(req: Request, { params }: { params: Promise<{ projectId: string; id: string }> }) {
  const unauthorized = await requireSession(req)
  if (unauthorized) return unauthorized
  const { projectId, id } = await params
  const [row] = await db.delete(themeFonts)
    .where(and(eq(themeFonts.id, Number(id)), eq(themeFonts.projectId, Number(projectId))))
    .returning()
  if (!row) return new Response('Not found', { status: 404 })
  await deleteUnreferencedMedia([row.url])
  return new Response(null, { status: 204 })
}
