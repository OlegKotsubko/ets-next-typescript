import { z } from 'zod'
import { defineModel, number, team } from '@/lib/overlays/widget-schema'

// Seats are shown from 1 up to `players_on_screen`, so substitutes listed at
// the end of the roster stay hidden.
export const { model, fields, actions } = defineModel({
  fields: [[
    team('team', { required: true, needsPlayers: true }),
    number('players_on_screen', { default: 5, min: 1, max: 10, int: true }),
  ]],
})
export type Data = z.infer<typeof model>
