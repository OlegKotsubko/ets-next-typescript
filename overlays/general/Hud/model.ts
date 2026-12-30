import { z } from 'zod'
import { defineModel, number, team } from '@/lib/overlays/widget-schema'

// Both teams must be picked before the HUD can be staged — the take
// routes refuse it otherwise. Scores are typed by the operator and can change
// while the HUD is on air; the teams cannot.
export const { model, fields, actions } = defineModel({
  fields: [
    [team('left_team', { required: true }), team('right_team', { required: true })],
    [
      number('left_score', { default: 0, min: 0, int: true, canLiveUpdate: true }),
      number('right_score', { default: 0, min: 0, int: true, canLiveUpdate: true }),
    ],
  ],
})
export type Data = z.infer<typeof model>
