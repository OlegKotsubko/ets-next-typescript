import { z } from 'zod'

// An empty form field is "missing", not 0 (which is a real note).
const wholeNumber = (min: number, max: number) => z.preprocess(
  (v) => (v === '' || v === null ? undefined : v),
  z.coerce.number({ invalid_type_error: `Enter ${min}–${max}` })
    .int(`Enter ${min}–${max}`).min(min, `Enter ${min}–${max}`).max(max, `Enter ${min}–${max}`),
)

export const midiNoteSchema = z.object({
  overlayId: z.coerce.number().int().positive('Pick an overlay'),
  name: z.string().trim().min(1, 'Enter a name').max(200),
  color: z.coerce.number().int().min(1).max(7),
  action: z.string().min(1, 'Pick an action'),
  note: wholeNumber(0, 127),
  // 0 would be a "note off" to the device.
  velocity: wholeNumber(1, 127),
})
export type MidiNoteInput = z.infer<typeof midiNoteSchema>
