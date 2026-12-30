import { createAssetSchema } from '@/db/schemas/assets'
import type { EntityDef } from './types'

export type Asset = {
  id: number
  projectId: number
  name: string
  url: string
  assetType: 'decor' | 'background'
  mimeType: string | null
  sizeBytes: number | null
  createdAt: string
  updatedAt: string
}

export const assetsEntityDef: EntityDef<Asset> = {
  entityName: 'Asset',
  fields: [
    { name: 'name', label: 'Name', widget: 'text', required: true },
    // Uploaded through the form rather than pasted: the field still holds a URL
    // string, so createAssetSchema is unchanged.
    {
      name: 'url',
      label: 'File',
      widget: 'media',
      mediaKind: 'any',
      shape: 'wide',
      required: true,
      autoNameField: 'name',
    },
    {
      name: 'assetType',
      label: 'Type',
      widget: 'select',
      options: [
        { value: 'decor', label: 'Decor' },
        { value: 'background', label: 'Background' },
      ],
    },
  ],
  createSchema: createAssetSchema,
  listImage: {
    headerName: 'Preview', shape: 'wide', url: (r) => r.url,
  },
  copyUrl: (r) => r.url,
  columns: [
    { field: 'name', headerName: 'Name' },
    { field: 'assetType', headerName: 'Type' },
  ],
}
