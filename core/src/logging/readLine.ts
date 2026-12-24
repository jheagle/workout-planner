import type { LineFields, LoggedLine } from './types.ts'

const wholeNumber = (text: string): number | null => /^\d+$/.test(text.trim()) && Number(text) > 0 ? Number(text) : null

/**
 * Read what was typed in the form.
 * @param fields - The fields as text. No weight means bodyweight. A comma works as the decimal point.
 * @returns The line, or what to fix, in words to show.
 */
export const readLine = ({ weight, unit, sets, count, timed }: LineFields): { line: LoggedLine } | { problem: string } => {
  const weightText = weight.trim().replace(',', '.')
  if (!/^(\d+(\.\d*)?|\.\d+)?$/.test(weightText)) return { problem: 'Weight should be a number, or empty for bodyweight.' }
  const setsRead = wholeNumber(sets)
  if (setsRead === null) return { problem: 'Sets should be a whole number, 1 or more.' }
  const countRead = wholeNumber(count)
  if (countRead === null) return { problem: `${timed ? 'Seconds' : 'Reps'} should be a whole number, 1 or more.` }
  const amount = Number(weightText)
  return {
    line: {
      sets: setsRead,
      ...(timed ? { seconds: countRead } : { reps: countRead }),
      weight: amount > 0 ? { amount, unit } : null
    }
  }
}
