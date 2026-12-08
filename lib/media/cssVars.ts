// Turns the active tournament theme into the CSS custom properties overlays
// already read (`var(--color-primary)`, `var(--color-accent)`, …). Pure on
// purpose: the naming contract between a theme colour and an overlay's SCSS is
// the load-bearing part, and it is testable here without a DOM.
import type { Asset } from '@/lib/entities/assets'
import type { Theme } from '@/lib/entities/themes'

// "Background Accent" | "bgAccent" | "text_muted" → "background-accent" | "bg-accent" | "text-muted"
function kebab(name: string): string {
  return name
    .trim()
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/[\s_]+/g, '-')
    .toLowerCase()
}

// The url() lands in a stylesheet, so a filename carrying a quote or backslash
// must not be able to close the string and inject declarations.
function cssUrl(url: string): string {
  const safe = url.replace(/["\\]/g, (c) => (c === '"' ? '%22' : '%5C')).replace(/[\r\n]+/g, '')
  return `url("${safe}")`
}

// Narrowed to what the mapping actually reads, so both a full DB row and the
// manifest's trimmed shape satisfy these without a cast.
type NamedAsset = Pick<Asset, 'id' | 'name' | 'url'>
type ThemeVars = Pick<Theme, 'colors' | 'assetIds'>

export function themeCssVars(theme: ThemeVars | null, assets: NamedAsset[]): Record<string, string> {
  if (!theme) return {}
  const vars: Record<string, string> = {}

  for (const { name, code } of theme.colors ?? []) {
    if (!name?.trim() || !code?.trim()) continue
    vars[`--color-${kebab(name)}`] = code
  }

  // asset_ids is an unenforced jsonb array of assets.id — a deleted asset leaves
  // a dangling id, which must be skipped rather than emitted as url("undefined").
  const byId = new Map(assets.map((a) => [a.id, a]))
  for (const id of theme.assetIds ?? []) {
    const asset = byId.get(id)
    if (!asset?.url || !asset.name?.trim()) continue
    vars[`--asset-${kebab(asset.name)}`] = cssUrl(asset.url)
  }

  return vars
}