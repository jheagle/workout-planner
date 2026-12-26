import type { DateString } from '../dates/types.ts'
import type { LastSession, LoggedEntry, LoggedLine, LoggingExercise } from './types.ts'

/** Only the line itself, without when and where it was saved. */
const toLine = ({ sets, reps, seconds, rir, weight }: LoggedLine): LoggedLine => ({
  ...(sets === undefined ? {} : { sets }),
  ...(reps === undefined ? {} : { reps }),
  ...(seconds === undefined ? {} : { seconds }),
  ...(rir === undefined ? {} : { rir }),
  weight
})

/**
 * An exercise's last session before today. It may still be only on this phone: the exercise's own lastSession knows
 * just what was imported.
 * @param exercise - The exercise.
 * @param entries - Every entry on this phone, in the order they were saved.
 * @param today - Today's lines are left out.
 */
export const latestSession = (exercise: LoggingExercise, entries: readonly LoggedEntry[], today: DateString): LastSession | undefined => {
  const earlier = entries.filter(entry => entry.exercise_id === exercise._id && entry.date < today)
  const date = earlier.map(entry => entry.date).toSorted().at(-1)
  const onPhone = date && { date, lines: earlier.filter(entry => entry.date === date).map(toLine) }
  const imported = exercise.lastSession && exercise.lastSession.date < today ? exercise.lastSession : undefined
  if (!onPhone || !imported) return onPhone || imported
  // The same day in both: the phone may have been copied halfway through it, or cleared since
  if (onPhone.date === imported.date) return onPhone.lines.length > imported.lines.length ? onPhone : imported
  return onPhone.date > imported.date ? onPhone : imported
}
