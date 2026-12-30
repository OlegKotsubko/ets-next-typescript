import type { ZodTypeAny } from 'zod'
import { catalog } from './catalog.generated'
import { packs } from './packs.generated'
import { DEFAULT_SIZE } from './size'
import type { CatalogEntry, OverlaySettings } from './types'
import type { FieldDescriptor } from './widget-schema'

// Admin/API-facing registry — no overlay components (keeps them out of this
// bundle). The kebab key comes from settings.model; zodModel is the validator.
const entries: CatalogEntry[] = catalog.map((row: { settings: OverlaySettings } & (typeof catalog)[number]) => ({
  model: row.settings.model,
  category: row.category,
  template: row.template,
  widgetName: row.settings.widgetName ?? row.template,
  preview: row.settings.preview,
  color: row.settings.color,
  isFullscreen: row.settings.isFullscreen,
  size: row.settings.size ?? DEFAULT_SIZE,
  allowedParticipantType: row.settings.allowedParticipantType,
  zodModel: row.zodModel as ZodTypeAny,
  fields: row.fields as FieldDescriptor[],
  actions: row.actions,
}))

const byModel = new Map(entries.map((e) => [e.model, e]))

// Available overlays for a tournament = titles whose pack (top-level overlays/
// folder = category) is one the tournament references. No 'general' fallback.
export function listOverlays(packs: string[]): CatalogEntry[] {
  return entries.filter((e) => packs.includes(e.category))
}
// The pack names a tournament can pick from — derived from the folder scan the
// codegen already baked into the catalog.
export function listCategories(): string[] {
  return Array.from(new Set(entries.map((e) => e.category))).sort()
}
export type PackLogo = { url: string; kind: 'image' | 'video' }
export type PackInfo = { name: string; title: string; logoUrl: string | null; logoKind: 'image' | 'video' }
// A pack's operator-facing config (overlays/<pack>/pack.ts); undefined for a
// pack folder that has none.
export function getPack(name: string): PackInfo | undefined {
  return (packs as readonly PackInfo[]).find((p) => p.name === name)
}
// The logo a tournament shows: the first selected pack with one (a file in
// public/overlays/<pack>/, found by codegen). UI only — broadcast never reads it.
export function getPackLogo(selectedPacks: string[]): PackLogo | null {
  for (const name of selectedPacks) {
    const pack = getPack(name)
    if (pack?.logoUrl) return { url: pack.logoUrl, kind: pack.logoKind }
  }
  return null
}
export function getCatalogEntry(model: string): CatalogEntry | undefined {
  return byModel.get(model)
}
export function getOverlayModel(model: string): ZodTypeAny | undefined {
  return byModel.get(model)?.zodModel
}
export function describeModel(model: string): FieldDescriptor[] {
  return byModel.get(model)?.fields ?? []
}
// The widget a newly placed overlay starts with: every field's declared
// default. Unlike model.parse({}), this works while required fields (a
// HUD's teams) are still empty — those are filled on the controller.
export function defaultWidget(model: string): Record<string, unknown> {
  return Object.fromEntries(describeModel(model)
    .filter((f) => f.default !== undefined)
    .map((f) => [f.name, f.default]))
}
export function isDeclaredAction(model: string, action: string): boolean {
  return byModel.get(model)?.actions.includes(action) ?? false
}
