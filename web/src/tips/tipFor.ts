import type { DateString } from '../../../core/src/dates/types'
import type { Tip } from './tips'
import { TIPS } from './tips'

const DAY = 24 * 60 * 60 * 1000

/**
 * The tip for a day: the same one all day, the next one tomorrow, and the first again after the last.
 * @param date - The day.
 */
export const tipFor = (date: DateString): Tip => TIPS[Date.parse(date) / DAY % TIPS.length] ?? TIPS[0]
