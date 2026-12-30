// The font files a tournament's theme may use. Browsers often report no type
// for a font, so a font goes by its extension plus the first bytes of the file.
export const MAX_FONT_BYTES = 10 * 1024 * 1024 // 10 MB
export const FONT_ACCEPT = '.woff2,.woff,.ttf'
const MAX_NAME = 120

const SIGNATURES: Record<string, number[][]> = {
  woff2: [[0x77, 0x4f, 0x46, 0x32]], // "wOF2"
  woff: [[0x77, 0x4f, 0x46, 0x46]], // "wOFF"
  // TrueType outlines, Apple's "true", and OpenType "OTTO" files named .ttf.
  ttf: [[0x00, 0x01, 0x00, 0x00], [0x74, 0x72, 0x75, 0x65], [0x4f, 0x54, 0x54, 0x4f]],
}

export function fontExtension(name: string): string | null {
  const ext = /\.([a-z0-9]+)$/i.exec(name)?.[1].toLowerCase()
  return ext && Object.hasOwn(SIGNATURES, ext) ? ext : null
}

/**
 * The name a font is saved and referred to by: the file's own name, minus any
 * folder and the characters that would need escaping inside `url("…")`.
 * Letters of any alphabet stay; NFC because macOS hands out decomposed names.
 */
export function fontFileName(raw: string): string {
  return (raw.split(/[/\\]/).pop() ?? '').normalize('NFC').replace(/[^\p{L}\p{M}\p{N}_.-]+/gu, '-')
}

/** Returns the reason a font is refused, or null. `name` is a `fontFileName`. */
export function validateFont(name: string, bytes: Uint8Array): string | null {
  const ext = fontExtension(name)
  if (!ext) return 'only woff2, woff and ttf fonts are accepted'
  if (name.length > MAX_NAME) return `the file name is longer than ${MAX_NAME} characters`
  if (bytes.byteLength === 0) return 'the file is empty'
  if (bytes.byteLength > MAX_FONT_BYTES) return 'the font is larger than 10 MB'
  if (!SIGNATURES[ext].some((sig) => sig.every((b, i) => bytes[i] === b))) return `this is not a valid ${ext} font`
  return null
}

export function fontMimeType(name: string): string {
  return `font/${fontExtension(name) ?? 'ttf'}`
}
