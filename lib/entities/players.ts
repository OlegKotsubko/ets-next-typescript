import { createPlayerSchema } from '@/db/schemas/players'
import type { CustomField } from '@/db/schemas/customFields'
import type { EntityDef } from './types'

export type PlayerPhoto = { photoType: string; url: string }

export type Player = {
  id: number
  projectId: number
  nickname: string
  firstName: string | null
  lastName: string | null
  game: string | null
  country: string | null
  birthDate: string | null
  socialLinks: Record<string, string>
  customFields: CustomField[]
  photos?: PlayerPhoto[]
  createdAt: string
  updatedAt: string
}

const PHOTO_TYPES = ['avatar', 'left', 'right', 'roster', 'left_lg', 'right_lg', 'statistics']

export const playersEntityDef: EntityDef<Player> = {
  entityName: 'Player',
  fields: [
    { name: 'nickname', label: 'Nickname', widget: 'text', required: true },
    { name: 'firstName', label: 'Name', widget: 'text' },
    { name: 'lastName', label: 'Surname', widget: 'text' },
    { name: 'game', label: 'Game', widget: 'text' },
    { name: 'country', label: 'Country', widget: 'text' },
    { name: 'birthDate', label: 'Birth date', widget: 'date' },
    { name: 'socialLinks', label: 'Social links', widget: 'social-links' },
    { name: 'photos', label: 'Photos', widget: 'typed-images', photoTypes: PHOTO_TYPES },
    { name: 'customFields', label: 'Custom fields', widget: 'custom-fields' },
  ],
  createSchema: createPlayerSchema,
  listImage: {
    headerName: 'Avatar', shape: 'square', url: (p) => p.photos?.find((ph) => ph.photoType === 'avatar')?.url ?? null,
  },
  columns: [
    { field: 'nickname', headerName: 'Nickname' },
    { field: 'firstName', headerName: 'Name' },
    { field: 'lastName', headerName: 'Surname' },
    { field: 'game', headerName: 'Game' },
    { field: 'country', headerName: 'Country' },
  ],
}
