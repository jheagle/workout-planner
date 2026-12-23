import type { DateString } from '../../../../core/src/dates/types'

/**
 * The first days of months to mark on a time axis, spread out so there are at most `count`.
 * @param from - The first day shown.
 * @param to - The last.
 * @param count - The most ticks there is room for.
 */
export const monthTicks = (from: DateString, to: DateString, count: number): DateString[] => {
  const monthOf = (date: DateString): number => Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7)) - 1
  const first = monthOf(from) + (from.endsWith('-01') ? 0 : 1)
  const last = monthOf(to)
  // Steps that keep landing on the same months each year
  const step = [1, 2, 3, 6, 12].find(months => Math.floor(last / months) - Math.ceil(first / months) + 1 <= count) ?? 24
  const ticks: DateString[] = []
  for (let month = Math.ceil(first / step) * step; month <= last; month += step) {
    ticks.push(`${String(Math.floor(month / 12))}-${String(month % 12 + 1).padStart(2, '0')}-01` as DateString)
  }
  return ticks
}
