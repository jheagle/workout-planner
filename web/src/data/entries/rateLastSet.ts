import { countSets } from '../../../../core/src/logging/countSets'
import { entryToWorkout } from '../../../../core/src/logging/entryToWorkout'
import { isSameSet } from '../../../../core/src/logging/isSameSet'
import type { SavedEntry } from '../../../../core/src/logging/types'
import type { Edit } from '../../../../core/src/changes/types'
import { userStore } from '../store/userStore'
import { readEntries } from './readEntries'

/** What became of the entries: the changed ones, and one that was added or is gone. */
export type RatedSet = { updated: SavedEntry[], added?: SavedEntry, removed?: SavedEntry }

/**
 * Say how many reps were in reserve in the last set of an exercise. A line of more sets is split, since it's only about
 * that one. When the set is then the same as the line before it, the two become one: '2 x 8' and not twice '1 x 8'.
 * @param lines - What was done of the exercise today, in order; its last set is the one meant.
 * @param rir - Reps in reserve; undefined for not sure.
 * @throws When its entry is gone, or can't be stored.
 */
export const rateLastSet = async (lines: readonly SavedEntry[], rir: number | undefined): Promise<RatedSet> => {
  let result: RatedSet = { updated: [] }
  await (await userStore()).save((now): Edit[] => {
    // All in one go, so a set can't be lost or counted twice
    const saved = readEntries(now)
    const find = (entry: SavedEntry | undefined): SavedEntry | undefined => saved.find(({ _id }) => _id === entry?._id)
    const last = find(lines.at(-1))
    const before = find(lines.at(-2))
    if (!last) throw new Error('No saved set')
    result = { updated: [] }
    if (last.rir === rir) return []

    const rated: SavedEntry = { ...last, sets: 1 }
    if (rir === undefined) delete rated.rir
    else rated.rir = rir
    const others = countSets([last]) - 1
    if (others > 0) {
      const rest = { ...last, sets: others }
      const added = { ...rated, _id: crypto.randomUUID(), saved_at: new Date().toISOString(), order: (saved.at(-1)?.order ?? 0) + 1 }
      result = { updated: [rest], added }
      return [rest, added].map(entry => ({ table: 'workouts', put: entryToWorkout(entry) }))
    }
    if (before && before.exercise_id === last.exercise_id && before.instead_of === last.instead_of && isSameSet(before, rated)) {
      const joined = { ...before, sets: countSets([before, rated]) }
      result = { updated: [joined], removed: last }
      return [{ table: 'workouts', put: entryToWorkout(joined) }, { table: 'workouts', remove: last._id }]
    }
    result = { updated: [rated] }
    return [{ table: 'workouts', put: entryToWorkout(rated) }]
  })
  return result
}
