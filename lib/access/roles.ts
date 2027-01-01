// Who may do what. Safe for the browser: the UI hides with it, the server
// decides with it (lib/access/authorize.ts).
export const ROLES = ['superadmin', 'title', 'midi', 'data'] as const
export type Role = (typeof ROLES)[number]

export const ROLE_LABELS: Record<Role, string> = {
  superadmin: 'Superadmin',
  title: 'Title operator',
  midi: 'MIDI operator',
  data: 'Data operator',
}

// The roles that open each area; a superadmin opens all of them.
const AREAS = {
  /** Users and passwords, File Management, and tournaments themselves: create, settings, delete. */
  admin: [],
  /** Rundowns and their controller. */
  rundowns: ['title'],
  midi: ['midi'],
  /** The Data section: entities, media, theme. */
  data: ['data'],
  /** Reading entities and uploading a tournament's files, which title forms need as well. */
  library: ['title', 'data'],
  /** Anyone who works in the tournament. */
  member: ['title', 'midi', 'data'],
} as const satisfies Record<string, readonly Role[]>
export type Area = keyof typeof AREAS

/** `users.role` is a comma-separated list; anything unknown in it opens nothing. */
export function parseRoles(role: string | null | undefined): Role[] {
  const named = (role ?? '').split(',')
  return ROLES.filter((r) => named.includes(r))
}

export function can(roles: readonly Role[], area: Area): boolean {
  return roles.includes('superadmin') || (AREAS[area] as readonly Role[]).some((r) => roles.includes(r))
}
