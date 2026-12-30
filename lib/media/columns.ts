// Which database columns hold an uploaded file's address. The delete cleanup
// (lib/storage/cleanup.ts) reads them to find a deleted row's files and to tell
// whether another row still uses one; scripts/swap-media-host.ts rewrites them.

type Column = { table: string; column: string }

// Every column an upload fills (SQL names). Pinned by a test against
// db/schema.ts: a new URL-looking column must be added here or to NOT_UPLOADS.
export const MEDIA_COLUMNS: Column[] = [
  { table: 'player_photos', column: 'url' },
  { table: 'team_logos', column: 'url' },
  { table: 'talents', column: 'photo_url' },
  { table: 'videos', column: 'url' },
  { table: 'sponsors', column: 'logo_url' },
  { table: 'assets', column: 'url' },
  { table: 'theme_fonts', column: 'url' },
  { table: 'rundowns', column: 'image' },
  { table: 'rundown_overlays', column: 'in_mixer' },
  { table: 'rundown_overlays', column: 'out_mixer' },
  { table: 'rundown_overlays', column: 'inner_mixer' },
  { table: 'rundown_overlays', column: 'background_video' },
  { table: 'rundown_overlays', column: 'background_image' },
]

// URL-looking columns that uploads never fill.
export const NOT_UPLOADS: Column[] = [
  { table: 'users', column: 'image' }, // the sign-in provider's avatar
  { table: 'rundown_overlays', column: 'preview_img' }, // a settings.ts preview address (bucket or any path)
]
