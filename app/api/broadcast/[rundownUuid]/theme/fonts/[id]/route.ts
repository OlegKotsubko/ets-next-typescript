import { readObject } from '@/lib/storage'
import { fontMimeType } from '@/lib/tournamentTheme/files'
import { getRundownTheme } from '@/lib/tournamentTheme/load'

// PUBLIC, like the stylesheet that names it. Only fonts of the rundown's own
// tournament are reachable.
export async function GET(_req: Request, { params }: { params: Promise<{ rundownUuid: string; id: string }> }) {
  const { rundownUuid, id } = await params
  const theme = await getRundownTheme(rundownUuid)
  const font = theme?.fonts.find((f) => f.id === Number(id))
  if (!font) return new Response('Not Found', { status: 404 })

  let bytes: Uint8Array | null = null
  try {
    bytes = await readObject(font.url)
  } catch (err) {
    console.error(`[theme] could not read font ${font.name}:`, err)
    return new Response('Font unavailable', { status: 502 })
  }
  if (!bytes) return new Response('Not Found', { status: 404 })
  return new Response(bytes as BodyInit, {
    headers: {
      'Content-Type': fontMimeType(font.name),
      // The address changes when the font is replaced (fontHref).
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}
