import { defineModel, number, text } from '@/lib/overlays/widget-schema'

// Shared by every opening-timer title. The operator types the countdown as
// hours/minutes/seconds (etalon bounds: 0–24 / 0–59 / 0–59); the title folds
// them into one count and ticks client-side.
export const OpeningTimer = defineModel({
  fields: [
    [
      number('hours', { default: 0, min: 0, max: 24, canLiveUpdate: true }),
      number('minutes', { default: 5, min: 0, max: 59, canLiveUpdate: true }),
      number('seconds', { default: 0, min: 0, max: 59, canLiveUpdate: true }),
    ],
    [text('text', { default: 'STARTS IN', canLiveUpdate: true })],
    [text('sub_text', { default: '', canLiveUpdate: true })],
  ],
  actions: ['start', 'stop', 'reset'],
})
