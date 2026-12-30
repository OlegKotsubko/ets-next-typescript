// How a theme's CSS and its fonts meet: the operator writes
// `url("fonts/<file name>")`, and the broadcast page gets the real address.
// Pure, and shared by the admin page (warnings) and the stylesheet route.
import { fontExtension, fontFileName } from './files'

type NamedFont = { name: string }

const URL_RE = /url\(\s*(?:"([^"]*)"|'([^']*)'|([^)'"\s]*))\s*\)/gi

/** What Copy path gives, and what the CSS is expected to say. */
export function fontPath(name: string): string {
  return `fonts/${name}`
}

// The file a url() names, or null when it is a full address, data: or #id.
// The folder is ignored: "fonts/a.ttf", "../fonts/a.ttf" and "a.ttf" are one.
function localFile(ref: string): string | null {
  if (!ref || /^([a-z][a-z0-9+.-]*:|\/\/|#)/i.test(ref)) return null
  try {
    return fontFileName(decodeURIComponent(ref.replace(/[?#].*$/, ''))) || null
  } catch {
    return null // a stray % — not a name we saved
  }
}

/** Replaces every url() that names one of `fonts` with `href(font)`; the rest stays as written. */
export function linkFonts<T extends NamedFont>(css: string, fonts: T[], href: (font: T) => string): string {
  return css.replace(URL_RE, (whole, dq?: string, sq?: string, bare?: string) => {
    const file = localFile(dq ?? sq ?? bare ?? '')
    const font = file === null ? undefined : fonts.find((f) => f.name === file)
    return font ? `url("${href(font)}")` : whole
  })
}

function namedFiles(css: string): Set<string> {
  const live = css.replace(/\/\*[\s\S]*?\*\//g, '')
  const files = [...live.matchAll(URL_RE)].map((m) => localFile(m[1] ?? m[2] ?? m[3] ?? ''))
  return new Set(files.filter((f): f is string => f !== null))
}

/** The added fonts the CSS uses — the ones worth preloading. */
export function usedFonts<T extends NamedFont>(css: string, fonts: T[]): T[] {
  const files = namedFiles(css)
  return fonts.filter((f) => files.has(f.name))
}

/** Font files the CSS names that have not been added. */
export function missingFonts(css: string, fonts: NamedFont[]): string[] {
  const added = new Set(fonts.map((f) => f.name))
  return [...namedFiles(css)].filter((f) => fontExtension(f) !== null && !added.has(f))
}

/** What "Insert example" adds: the variables the titles read, and one font. */
export const EXAMPLE_CSS = `@font-face {
  font-family: "Title Font";
  src: url("fonts/YourFont.woff2") format("woff2");
  font-weight: 400;
  font-display: block;
}

:root {
  --font-display: "Title Font", sans-serif;
  --color-primary: #ffffff;
  --color-accent: #ffd400;
  --color-bg: rgba(0, 0, 0, 0.85);
  --color-bg-accent: rgba(0, 0, 0, 0.6);
}
`
