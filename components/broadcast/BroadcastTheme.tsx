import { connection } from 'next/server'
import { usedFonts } from '@/lib/tournamentTheme/css'
import { fontMimeType } from '@/lib/tournamentTheme/files'
import { fontHref, stylesheetHref } from '@/lib/tournamentTheme/links'
import { getRundownTheme } from '@/lib/tournamentTheme/load'

// A slow database must not hold the page back: without a theme the titles still
// play, in their fallback look.
const LOOKUP_TIMEOUT_MS = 3000

async function lookUp(rundownUuid: string) {
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error('timed out')), LOOKUP_TIMEOUT_MS)
  })
  try {
    return await Promise.race([getRundownTheme(rundownUuid), timeout])
  } catch (err) {
    console.error(`[theme] no theme for rundown ${rundownUuid}:`, err)
    return null
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Links the tournament's CSS and the fonts it uses, in the first HTML of /air
 * and /preview: the browser has the look before it draws the first title.
 * Read once per page load — a theme change arrives on reload, on purpose.
 */
export async function BroadcastTheme({ rundownUuid }: { rundownUuid: string }) {
  // Without this Next may keep the first visit's HTML, and its theme, for good.
  await connection()
  const theme = await lookUp(rundownUuid)
  if (!theme?.css.trim()) return null
  return (
    <>
      <link rel="stylesheet"
        href={stylesheetHref(rundownUuid)}
        precedence="theme" />
      {usedFonts(theme.css, theme.fonts).map((font) => (
        <link key={font.id}
          rel="preload"
          as="font"
          type={fontMimeType(font.name)}
          href={fontHref(rundownUuid, font)}
          crossOrigin="anonymous" />
      ))}
    </>
  )
}
