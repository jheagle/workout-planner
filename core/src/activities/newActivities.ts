import type { NewActivity } from './types.ts'

const sameness = ({ date, type, seconds, meters, source }: NewActivity): string => JSON.stringify([date, type, seconds, meters ?? null, source ?? null])

/**
 * The activities that aren't stored yet, so an import can run again on a newer export. Two are the same when the day,
 * type, time, distance and source are: the original's id would lead to its page, so it isn't kept.
 * @param activities - what an export holds
 * @param stored - the rows already in the database
 */
export const newActivities = (activities: NewActivity[], stored: NewActivity[]): NewActivity[] => {
  const known = new Set(stored.map(sameness))
  return activities.filter(activity => {
    const key = sameness(activity)
    if (known.has(key)) return false
    known.add(key)
    return true
  })
}
