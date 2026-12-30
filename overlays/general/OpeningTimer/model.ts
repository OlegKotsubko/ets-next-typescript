import { z } from 'zod'
import { OpeningTimer } from '@/models/OpeningTimer'

export const { model, fields, actions } = OpeningTimer
export type Data = z.infer<typeof model>
