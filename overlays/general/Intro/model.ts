import { z } from 'zod'
import { defineModel, text } from '@/lib/overlays/widget-schema'

export const { model, fields, actions } = defineModel({
  fields: [[
    text('heading', { default: 'WELCOME', canLiveUpdate: true }),
    text('subheading', { default: '' }),
  ]],
})
export type Data = z.infer<typeof model>
