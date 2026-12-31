/** The photo a line-up title shows for a player, or null when there is none it can use. */
export const lineupPhoto = (photos: Record<string, string>): string | null => photos.roster ?? photos.avatar ?? null
