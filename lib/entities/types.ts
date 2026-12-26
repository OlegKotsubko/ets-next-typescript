import type { ZodTypeAny } from 'zod'
import type { Asset } from './assets'
import type { Video } from './videos'

export type FieldDef = {
  name: string
  label: string
  widget: 'text' | 'textarea' | 'select' | 'social-links' | 'typed-images' | 'roster' | 'media'
  options?: { value: string; label: string }[]
  photoTypes?: string[] // for the 'typed-images' widget
  // 'media' widget (see components/admin/media/MediaField.tsx)
  mediaKind?: 'image' | 'video' | 'any'
  shape?: 'wide' | 'square'
  /** Required: it can be replaced but not emptied. */
  required?: boolean
  /** Let the operator pick from this project's saved files as well as upload. */
  library?: { source: 'assets' | 'videos'; assetType?: Asset['assetType']; videoType?: Video['videoType'] }
  /** 'id': the form value is a library row's id (a sponsor's video), not a URL. */
  valueAs?: 'url' | 'id'
  // Sibling field to fill with the uploaded file's own name, unless the
  // operator has already typed one there.
  autoNameField?: string
}

export type EntityDef<TRow> = {
  entityName: string
  // Irregular plurals only (e.g. 'Matches'); defaults to `${entityName}s`. It
  // names the list hook (`useList<Plural>Query`) and the page title.
  pluralName?: string
  fields: FieldDef[]
  createSchema: ZodTypeAny
  columns: { field: keyof TRow & string; headerName: string }[]
}

export function entityPlural(def: Pick<EntityDef<unknown>, 'entityName' | 'pluralName'>): string {
  return def.pluralName ?? `${def.entityName}s`
}
