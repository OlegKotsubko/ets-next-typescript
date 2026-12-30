import { number, sponsors } from '@/lib/overlays/widget-schema'
import { OpeningTimer } from './OpeningTimer'

// An opening timer with a rotating row of sponsors. None of the three fields
// can change while the title is live (etalon parity).
export const OpeningTimerSponsors = OpeningTimer.extend({
  fields: [
    [sponsors('sponsors')],
    [
      number('rotation_interval', { label: 'Rotation interval (sec)', default: 10, min: 1, int: true }),
      number('sponsors_per_slide', { default: 1, min: 1, max: 6, int: true }),
    ],
  ],
  check: ({ sponsors: picked, sponsors_per_slide: perSlide }) => {
    const count = picked.length
    if (!count || perSlide <= count) return undefined
    return {
      sponsors_per_slide: count === 1
        ? 'Only 1 sponsor is picked — use 1'
        : `Only ${count} sponsors are picked — use ${count} or less`,
    }
  },
})
