import { z } from 'zod'
import { defineWidget, number, team } from '@/lib/overlays/widget-schema'

// Both teams must be picked before the HUD can be staged — the take
// routes refuse it otherwise. Scores are typed by the operator and can change
// while the HUD is on air; the teams cannot.
export const { model, fields } = defineWidget({
  left_team: team({ label: 'Left team', required: true }),
  right_team: team({ label: 'Right team', required: true }),
  left_score: number({ label: 'Left score', default: 0, min: 0, int: true, canLiveUpdate: true }),
  right_score: number({ label: 'Right score', default: 0, min: 0, int: true, canLiveUpdate: true }),
})
export const actions = [] as const
export type Data = z.infer<typeof model>
