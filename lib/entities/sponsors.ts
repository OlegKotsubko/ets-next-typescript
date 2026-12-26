import { createSponsorSchema } from '@/db/schemas/sponsors'
import type { EntityDef } from './types'

export type Sponsor = {
  id: number
  projectId: number
  name: string
  logoUrl: string | null
  videoId: number | null
  createdAt: string
  updatedAt: string
}

export const sponsorsEntityDef: EntityDef<Sponsor> = {
  entityName: 'Sponsor',
  fields: [
    { name: 'name', label: 'Name', widget: 'text' },
    {
      name: 'logoUrl', label: 'Logo', widget: 'media', mediaKind: 'image', shape: 'square',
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
  ],
  createSchema: createSponsorSchema,
  columns: [
    { field: 'name', headerName: 'Name' },
  ],
}
