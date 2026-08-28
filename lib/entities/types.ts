import type { ZodTypeAny } from 'zod'

export type FieldDef = {
  name: string
  label: string
  widget: 'text' | 'textarea' | 'select' | 'social-links' | 'typed-images' | 'roster' | 'asset-picker' | 'file'
  options?: { value: string; label: string }[]
  photoTypes?: string[] // for the 'typed-images' widget
  accept?: string // for the 'file' widget — an <input type="file"> accept list
  // 'file' only: sibling field to fill with the uploaded file's own name, unless
  // the operator has already typed one there.
  autoNameField?: string
}

export type EntityDef<TRow> = {
  entityName: string
  fields: FieldDef[]
  createSchema: ZodTypeAny
  columns: { field: keyof TRow & string; headerName: string }[]
}
