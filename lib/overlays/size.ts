// A title's canvas, in px. Most are drawn for 1920×1080; one made for another
// screen (an LED wall, a stage banner) declares its own `size` in settings.ts.
export type OverlaySize = { width: number; height: number }

export const DEFAULT_SIZE: OverlaySize = { width: 1920, height: 1080 }

/** The smallest canvas that holds all of these titles; the default when there are none. */
export function coveringSize(sizes: Array<OverlaySize | undefined>): OverlaySize {
  if (sizes.length === 0) return DEFAULT_SIZE
  const known = sizes.map((s) => s ?? DEFAULT_SIZE)
  return {
    width: Math.max(...known.map((s) => s.width)),
    height: Math.max(...known.map((s) => s.height)),
  }
}
