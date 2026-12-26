import type { LineFields, LoggedLine } from './types.ts'

const wholeNumber = (text: string): number | null => /^\d+$/.test(text.trim()) && Number(text) > 0 ? Number(text) : null

/**
 * Read what was typed in the form.
 * @param fields - The fields as text. No weight means bodyweight. A comma works as the decimal point. A hold has no reps
 *   in reserve.
 * @returns The line, or which field to fix.
 */
export const readLine = ({ weight, unit, sets, count, timed, rir }: LineFields): { line: LoggedLine } | { problem: 'weight' | 'sets' | 'reps' | 'seconds' } => {
  const weightText = weight.trim().replace(',', '.')
  if (!/^(\d+(\.\d*)?|\.\d+)?$/.test(weightText)) return { problem: 'weight' }
  const setsRead = wholeNumber(sets)
  if (setsRead === null) return { problem: 'sets' }
  const countRead = wholeNumber(count)
  if (countRead === null) return { problem: timed ? 'seconds' : 'reps' }
  const amount = Number(weightText)
  return {
    line: {
      sets: setsRead,
      ...(timed ? { seconds: countRead } : { reps: countRead, ...(rir === undefined ? {} : { rir }) }),
      weight: amount > 0 ? { amount, unit } : null
    }
  }
}
