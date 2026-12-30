import { createVideoSchema } from '@/db/schemas/videos'
import type { EntityDef } from './types'

export type Video = {
  id: number
  projectId: number
  name: string
  url: string
  videoType: 'mixer' | 'background'
  createdAt: string
  updatedAt: string
}

export const videosEntityDef: EntityDef<Video> = {
  entityName: 'Video',
  fields: [
    { name: 'name', label: 'Name', widget: 'text', required: true },
    // Uploaded through the form (same /uploads endpoint as Assets): the field
    // still holds a URL string, so createVideoSchema is unchanged.
    {
      name: 'url',
      label: 'File',
      widget: 'media',
      mediaKind: 'video',
      shape: 'wide',
      required: true,
      autoNameField: 'name',
    },
    {
      name: 'videoType',
      label: 'Type',
      widget: 'select',
      options: [
        { value: 'mixer', label: 'Mixer / stinger' },
        { value: 'background', label: 'Background loop' },
      ],
    },
  ],
  createSchema: createVideoSchema,
  listImage: {
    headerName: 'Preview', shape: 'wide', url: (r) => r.url,
  },
  copyUrl: (r) => r.url,
  columns: [
    { field: 'name', headerName: 'Name' },
    { field: 'videoType', headerName: 'Type' },
  ],
}
