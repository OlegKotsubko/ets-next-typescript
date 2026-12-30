import { linkFonts } from '@/lib/tournamentTheme/css'
import { fontHref } from '@/lib/tournamentTheme/links'
import { getRundownTheme } from '@/lib/tournamentTheme/load'

// PUBLIC, like the media manifest: an OBS browser source has no session, and the
// unguessable rundown uuid is its token. Do not add requireSession here.
export async function GET(_req: Request, { params }: { params: Promise<{ rundownUuid: string }> }) {
  const { rundownUuid } = await params
  const theme = await getRundownTheme(rundownUuid)
  if (!theme) return new Response('Not Found', { status: 404 })
  return new Response(linkFonts(theme.css, theme.fonts, (font) => fontHref(rundownUuid, font)), {
    headers: {
      'Content-Type': 'text/css; charset=utf-8',
      // A reload must show the CSS that was just saved.
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}
