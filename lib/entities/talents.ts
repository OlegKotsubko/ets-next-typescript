import { createTalentSchema } from '@/db/schemas/talents'
import type { CustomField } from '@/db/schemas/customFields'
import type { EntityDef } from './types'

export type Talent = {
  id: number
  projectId: number
  nickname: string
  socialLinks: Record<string, string>
  customFields: CustomField[]
  photoUrl: string | null
  createdAt: string
  updatedAt: string
}

export const talentsEntityDef: EntityDef<Talent> = {
  entityName: 'Talent',
  fields: [
    { name: 'nickname', label: 'Nickname', widget: 'text', required: true },
    {
      name: 'photoUrl', label: 'Photo', widget: 'media', mediaKind: 'image', shape: 'square',
    },
    { name: 'socialLinks', label: 'Social links', widget: 'social-links' },
    { name: 'customFields', label: 'Custom fields', widget: 'custom-fields' },
  ],
  createSchema: createTalentSchema,
  listImage: {
    headerName: 'Photo', shape: 'square', url: (t) => t.photoUrl,
  },
  columns: [
    { field: 'nickname', headerName: 'Nickname' },
  ],
}
