import type { DateString } from '../../../core/src/dates/types'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/**
 * A date's month and year for an axis: 'Jul 25'.
 * @param date - Any day of the month.
 */
export const formatMonth = (date: DateString): string => `${MONTHS[Number(date.slice(5, 7)) - 1] ?? ''} ${date.slice(2, 4)}`
