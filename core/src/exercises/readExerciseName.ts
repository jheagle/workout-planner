/** Longer than any real name, short enough for a list on a phone. */
export const LONGEST_NAME = 80

const forComparing = (name: string): string => name.normalize('NFC').toLowerCase()

/**
 * Read the name typed for a new exercise.
 * @param text - What was typed. Spaces around it, and doubled ones, don't count.
 * @param exercises - Every exercise there is already.
 * @returns The name to use, the exercise that already has it (in capitals or not), or what's wrong.
 */
export const readExerciseName = <T extends { name: string }>(text: string, exercises: readonly T[]): { name: string } | { existing: T } | { problem: 'empty' | 'tooLong' } => {
  const name = text.trim().replace(/\s+/g, ' ')
  if (name === '') return { problem: 'empty' }
  if (name.length > LONGEST_NAME) return { problem: 'tooLong' }
  const existing = exercises.find(exercise => forComparing(exercise.name) === forComparing(name))
  return existing ? { existing } : { name }
}
