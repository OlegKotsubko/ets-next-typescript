import type { ThemeFont } from './types'

export function stylesheetHref(rundownUuid: string): string {
  return `/api/broadcast/${rundownUuid}/theme/styles.css`
}

// Served from our own address: a browser refuses a font from another origin
// unless the bucket sends CORS headers. A replaced font keeps its row, so its
// stored file's name goes in the query to make the cached copy a different one.
export function fontHref(rundownUuid: string, font: ThemeFont): string {
  const version = encodeURIComponent(font.url.split('/').pop() ?? '')
  return `/api/broadcast/${rundownUuid}/theme/fonts/${font.id}?v=${version}`
}
