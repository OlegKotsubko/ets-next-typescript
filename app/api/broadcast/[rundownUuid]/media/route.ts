import { getRundownMediaManifest } from '@/lib/media/manifest'

// PUBLIC, like the SSE stream beside it: OBS/vMix browser sources cannot carry a
// session cookie, so the unguessable rundown uuid IS the bearer token. Holding
// the uuid already grants the live composition via /air/[uuid]; this grants the
// same tournament's media list. Do not add requireSession here — it would take
// the broadcast pages off air.
export async function GET(_req: Request, { params }: { params: Promise<{ rundownUuid: string }> }) {
  const { rundownUuid } = await params
  const manifest = await getRundownMediaManifest(rundownUuid)
  if (!manifest) return new Response('Not Found', { status: 404 })

  return Response.json(manifest, {
    // An operator who adds an asset and reloads the browser source must get the
    // new manifest; a cached one is a missing graphic on air.
    headers: { 'Cache-Control': 'no-store' },
  })
}