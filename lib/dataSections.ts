// The Data section's entity pages, in hub order. Shared by the hub grid and
// the breadcrumbs so a slug always resolves to the same label.
export const DATA_SECTIONS = [
  { slug: 'players', label: 'Players', description: 'Player profiles and typed photos' },
  { slug: 'teams', label: 'Teams', description: 'Teams, logos and rosters' },
  { slug: 'talents', label: 'Talents', description: 'Casters, hosts and analysts' },
  { slug: 'sponsors', label: 'Sponsors', description: 'Sponsor names and logos' },
  { slug: 'themes', label: 'Themes', description: 'Tournament colors for overlays' },
  { slug: 'matches', label: 'Matches', description: 'Matches and seatings' },
  { slug: 'brackets', label: 'Brackets', description: 'Tournament brackets' },
  { slug: 'assets', label: 'Assets', description: 'Images and other files' },
  { slug: 'videos', label: 'Videos', description: 'Stingers and background videos' },
] as const

export function dataSectionLabel(slug: string | undefined): string | undefined {
  return DATA_SECTIONS.find((s) => s.slug === slug)?.label
}
