<<<<<<< HEAD
import { localDate } from './localDate'
import type { DateString } from './types'
=======
import { localDate } from './localDate.ts'
import type { DateString } from './types.ts'
>>>>>>> main

/**
 * A 'YYYY-MM-DD' date as local midnight, or null when it isn't a real date.
 * @param {string} text
 * @returns {(Date|null)}
 */
export const parseDate = (text: DateString): Date | null => {
    // we expect [DateString, YYYY, MM, DD] or null
    const match: RegExpExecArray | null = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text)
    if (!match) return null
    const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
    return localDate(date) === text ? date : null
}
