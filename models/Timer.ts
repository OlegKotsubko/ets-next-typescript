import { defineWidget, number, text } from '@/lib/overlays/widget-schema'

// Shared field + action contract for timer-style overlays. The operator authors
// the countdown as hours/minutes/seconds (etalon bounds: 0–24 / 0–59 / 0–59);
// the overlay folds them into one count and ticks client-side.
export const TimerFields = {
  hours: number({ label: 'Hours', default: 0, min: 0, max: 24, canLiveUpdate: true }),
  minutes: number({ label: 'Minutes', default: 5, min: 0, max: 59, canLiveUpdate: true }),
  seconds: number({ label: 'Seconds', default: 0, min: 0, max: 59, canLiveUpdate: true }),
  label: text({ label: 'Label', default: 'STARTS IN', canLiveUpdate: true }),
}
export const TimerActions = ['start', 'stop', 'reset'] as const
export const timerWidget = () => defineWidget(TimerFields)
