import { z } from 'zod'

// More-settings fields: the form sends '' for "none", which clears the column.
const emptyToNull = (v: unknown) => (v === '' ? null : v)
const mediaUrl = z.preprocess(emptyToNull, z.string().min(1).nullable()).optional()
const cutPoint = z.preprocess(emptyToNull, z.coerce.number().min(0).nullable()).optional() // ms

export const updateRundownOverlaySchema = z.object({
  widgetName: z.string().min(1).optional(),
  layer: z.coerce.number().int().min(1).max(7).optional(),
  color: z.coerce.number().int().min(1).max(7).optional(),
  displayFilter: z.string().nullish(),
  isFullscreen: z.boolean().optional(),
  inMixer: mediaUrl,
  outMixer: mediaUrl,
  innerMixer: mediaUrl,
  inTransitionCutPoint: cutPoint,
  outTransitionCutPoint: cutPoint,
  backgroundVideo: mediaUrl,
  backgroundImage: mediaUrl,
  // Validated against the overlay's model.ts in the route.
  widget: z.record(z.string(), z.unknown()).optional(),
})
export type UpdateRundownOverlayInput = z.infer<typeof updateRundownOverlaySchema>

// A template is placed when its form is first saved, so it takes the same
// settings as an edit. The widget is not one of them: it starts from the
// model's defaults and is edited on the controller.
export const createRundownOverlaySchema = updateRundownOverlaySchema.omit({ widget: true }).extend({
  model: z.string().min(1),
  layer: z.coerce.number().int().min(1).max(7).default(1),
  color: z.coerce.number().int().min(1).max(7).default(1),
})
export type CreateRundownOverlayInput = z.infer<typeof createRundownOverlaySchema>

export const reorderSchema = z.object({ orderedIds: z.array(z.number().int()).min(1) })
