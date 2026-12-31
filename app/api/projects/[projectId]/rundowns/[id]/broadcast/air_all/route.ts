import { eq } from 'drizzle-orm'
import { db } from '@/db'
import { rundowns } from '@/db/schema'
import { sessionUser } from '@/lib/crud/sessionUser'
import { getSnapshot, publish } from '@/lib/broadcast/bus'
import { upsertById } from '@/lib/broadcast/liveReducer'
import { parseStinger, playStinger, withoutMixers } from '@/lib/broadcast/stinger'

export const runtime = 'nodejs'

// Take the whole staged preview set to air at once (the AIR button). The
// full-screen-clears-air rule decides what stays: a staged set with a
// fullscreen title replaces air; one without is added on top of what is
// already on air (a title already there is updated, not doubled). The etalon
// replaced air on every take; keeping air under non-fullscreen takes is ours.
export async function POST(req: Request, { params }: { params: Promise<{ projectId: string; id: string }> }) {
  const user = await sessionUser(req)
  if (user instanceof Response) return user
  const { id } = await params
  const body = await req.json().catch(() => ({})) as { stinger?: unknown }
  const parsedStinger = parseStinger(body.stinger)
  if (!parsedStinger.ok) return Response.json({ error: 'stinger must be a URL string' }, { status: 400 })

  const [rundown] = await db.select().from(rundowns).where(eq(rundowns.id, Number(id)))
  if (!rundown) return Response.json({ error: 'Rundown not found' }, { status: 404 })

  const staged = getSnapshot(rundown.uuid, 'preview')
  // etalon for_air_is_fullscreen: any fullscreen template in the take.
  const fullscreen = staged.some((o) => o.isFullscreen)
  const stinger = fullscreen ? parsedStinger.stinger : undefined
  if (stinger) playStinger(rundown.uuid, 'air', stinger)
  const onAir = getSnapshot(rundown.uuid, 'air')
  // A button pressed on preview (a timer's start) stays on preview: a title
  // reaches air with only the last button pressed there, if any.
  const taken = (stinger ? staged.map(withoutMixers) : staged).map((o) => ({
    ...o, data: { ...o.data, command: onAir.find((a) => a.id === o.id)?.data.command },
  }))
  const base = fullscreen ? [] : onAir
  const by = { userId: user.id, projectId: rundown.projectId }
  publish(rundown.uuid, 'air', { type: 'air', data: taken.reduce(upsertById, base) }, by)
  return new Response(null, { status: 200 })
}
