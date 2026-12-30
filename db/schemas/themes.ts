import { z } from 'zod'

export const MAX_THEME_CSS = 200_000

export const saveThemeSchema = z.object({
  css: z.string().max(MAX_THEME_CSS, `The CSS can be at most ${MAX_THEME_CSS.toLocaleString('en-US')} characters`),
})
export type SaveThemeInput = z.infer<typeof saveThemeSchema>
