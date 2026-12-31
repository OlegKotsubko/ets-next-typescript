import { getCatalogEntry } from '@/lib/overlays/catalog'

/** What a MIDI note can be tied to: the title's life on air, then its own buttons. */
export function midiActions(model: string): string[] {
  return ['on', 'off', 'update', ...(getCatalogEntry(model)?.actions ?? [])]
}
