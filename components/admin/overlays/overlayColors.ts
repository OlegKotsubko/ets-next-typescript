// UI tag swatches for overlay color 1..7 (admin listing only — broadcast
// colors come from the tournament theme). The etalon's COLORS
// (`ets-react-poc` constants/constants.js): same ids, names and hexes.
export const OVERLAY_COLOR_OPTIONS = [
  { id: 1, name: 'green', hex: '#0d8e04' },
  { id: 2, name: 'blue', hex: '#0022ff' },
  { id: 3, name: 'yellow', hex: '#e1fa00' },
  { id: 4, name: 'red', hex: '#f00' },
  { id: 5, name: 'orange', hex: '#f18a05' },
  { id: 6, name: 'pink', hex: '#f105c2' },
  { id: 7, name: 'purple', hex: '#600edc' },
] as const

export const OVERLAY_COLORS = OVERLAY_COLOR_OPTIONS.map((c) => c.hex)

export function overlayColor(n: number): string {
  const i = Math.min(Math.max(Math.trunc(n) - 1, 0), OVERLAY_COLORS.length - 1)
  return OVERLAY_COLORS[i]
}
