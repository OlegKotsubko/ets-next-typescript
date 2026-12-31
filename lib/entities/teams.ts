import { createTeamSchema } from '@/db/schemas/teams'
import type { CustomField } from '@/db/schemas/customFields'
import type { EntityDef } from './types'

export type TeamLogo = { photoType: string; url: string }
// A roster is listed in seat order: the first member sits in seat 1.
export type TeamRosterMember = { playerId: number; isCaptain: boolean; isStandIn: boolean }

export type Team = {
  id: number
  projectId: number
  name: string
  country: string | null
  socialLinks: Record<string, string>
  customFields: CustomField[]
  logos?: TeamLogo[]
  roster?: TeamRosterMember[]
  createdAt: string
  updatedAt: string
}

const LOGO_TYPES = ['logo', 'ets_logo', 'ets_graphics']

// Overlays render the ETS logo; a team without one falls back to its plain logo.
const ON_AIR_LOGOS = ['ets_logo', 'logo']

/** The `team_players` rows of a roster: its order is the seating. */
export const rosterRows = <T extends TeamRosterMember>(teamId: number, roster: T[]) => (
  roster.map((r, i) => ({ ...r, teamId, seat: i + 1 }))
)

/** The logo a title shows for a team, or null when it has none it can use. */
export function onAirLogo(logos: TeamLogo[] = []): string | null {
  for (const type of ON_AIR_LOGOS) {
    const hit = logos.find((l) => l.photoType === type)
    if (hit) return hit.url
  }
  return null
}

// The plain logo, or whichever other one the team has.
const teamLogo = (t: Team) => (t.logos?.find((l) => l.photoType === 'logo') ?? t.logos?.[0])?.url ?? null

export const teamsEntityDef: EntityDef<Team> = {
  entityName: 'Team',
  fields: [
    { name: 'name', label: 'Name', widget: 'text', required: true },
    { name: 'country', label: 'Country', widget: 'text' },
    { name: 'socialLinks', label: 'Social links', widget: 'social-links' },
    { name: 'logos', label: 'Logos', widget: 'typed-images', photoTypes: LOGO_TYPES },
    { name: 'roster', label: 'Roster', widget: 'roster' },
    { name: 'customFields', label: 'Custom fields', widget: 'custom-fields' },
  ],
  createSchema: createTeamSchema,
  listImage: {
    headerName: 'Logo', shape: 'square', fit: 'contain', url: teamLogo,
  },
  columns: [
    { field: 'name', headerName: 'Name' },
    { field: 'country', headerName: 'Country' },
  ],
}
