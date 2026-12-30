import { createSponsorSchema } from '@/db/schemas/sponsors'
import type { CustomField } from '@/db/schemas/customFields'
import type { EntityDef } from './types'

export type Sponsor = {
  id: number
  projectId: number
  name: string
  logoUrl: string | null
  videoId: number | null
  customFields: CustomField[]
  createdAt: string
  updatedAt: string
}

export const sponsorsEntityDef: EntityDef<Sponsor> = {
  entityName: 'Sponsor',
  fields: [
    { name: 'name', label: 'Name', widget: 'text', required: true },
    {
      name: 'logoUrl', label: 'Logo', widget: 'media', mediaKind: 'image', shape: 'square', required: true,
    },
    // Stores a video row's id, so it can only be picked, not uploaded.
    {
      name: 'videoId',
      label: 'Video',
      widget: 'media',
      mediaKind: 'video',
      shape: 'wide',
      library: { source: 'videos' },
      valueAs: 'id',
    },
    { name: 'customFields', label: 'Custom fields', widget: 'custom-fields' },
  ],
  createSchema: createSponsorSchema,
  listImage: {
    headerName: 'Logo', shape: 'square', fit: 'contain', url: (s) => s.logoUrl,
  },
  columns: [
    { field: 'name', headerName: 'Name' },
  ],
}
