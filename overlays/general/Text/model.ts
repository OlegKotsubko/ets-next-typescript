import { z } from 'zod'
import { defineModel, text } from '@/lib/overlays/widget-schema'

export const { model, fields, actions } = defineModel({
  fields: [[text('text', { label: 'Headline', default: 'Text sample', canLiveUpdate: true })]],
})
export type Data = z.infer<typeof model>
