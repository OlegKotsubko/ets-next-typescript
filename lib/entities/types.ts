import type { ZodTypeAny } from 'zod'
import type { Asset } from './assets'
import type { Video } from './videos'

export type FieldDef = {
  name: string
  label: string
  widget: 'text' | 'textarea' | 'date' | 'select' | 'social-links' | 'custom-fields' | 'typed-images' | 'roster' | 'media'
  options?: { value: string; label: string }[]
  photoTypes?: string[] // for the 'typed-images' widget
  // 'media' widget (see components/admin/media/MediaField.tsx)
  mediaKind?: 'image' | 'video' | 'any'
  shape?: 'wide' | 'square'
  /** Marks the label with an asterisk; a media field can then be replaced but not emptied. The rule itself is in the Zod schema. */
  required?: boolean
  /** Let the operator pick from this project's saved files as well as upload. */
  library?: { source: 'assets' | 'videos'; assetType?: Asset['assetType']; videoType?: Video['videoType'] }
  /** 'id': the form value is a library row's id (a sponsor's video), not a URL. */
  valueAs?: 'url' | 'id'
  // Sibling field to fill with the uploaded file's own name, unless the
  // operator has already typed one there.
  autoNameField?: string
}

/** The picture in the table, between the ID and the name. */
export type ListImage<TRow> = {
  headerName: string
  shape: 'wide' | 'square'
  /** 'contain' keeps a whole logo visible; the default 'cover' fills the box. */
  fit?: 'cover' | 'contain'
  url: (row: TRow) => string | null
}

export type EntityDef<TRow> = {
  entityName: string
  // Irregular plurals only (e.g. 'Matches'); defaults to `${entityName}s`. It
  // names the list hook (`useList<Plural>Query`) and the page title.
  pluralName?: string
  fields: FieldDef[]
  createSchema: ZodTypeAny
  listImage: ListImage<TRow>
  /** Adds a Copy URL button to each table row, for entities that are a file. */
  copyUrl?: (row: TRow) => string
  columns: { field: keyof TRow & string; headerName: string }[]
}

export function entityPlural(def: Pick<EntityDef<unknown>, 'entityName' | 'pluralName'>): string {
  return def.pluralName ?? `${def.entityName}s`
}
