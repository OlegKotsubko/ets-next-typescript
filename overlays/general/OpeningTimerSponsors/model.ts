import { z } from 'zod'
import { OpeningTimerSponsors } from '@/models/OpeningTimerSponsors'

export const { model, fields, actions } = OpeningTimerSponsors
export type Data = z.infer<typeof model>
