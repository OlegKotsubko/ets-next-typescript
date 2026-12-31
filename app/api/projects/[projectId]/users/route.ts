import { asc } from 'drizzle-orm'
import { db } from '@/db'
import { users } from '@/db/schema'
import { requireSession } from '@/lib/crud/requireSession'

// Everyone a MIDI page can follow. Ids and names only: any signed-in user may
// read this.
export async function GET(req: Request) {
  const unauthorized = await requireSession(req)
  if (unauthorized) return unauthorized
  return Response.json(await db.select({ id: users.id, name: users.name }).from(users).orderBy(asc(users.name)))
}
