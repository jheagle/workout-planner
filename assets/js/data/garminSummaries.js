/**
 * Strength sessions from a Garmin Connect export's summaries (WP-11), for days with no typed log anywhere else.
 * Each summary exercise has only totals: sets, reps, and volume (grams lifted). So a session becomes set groups
 * with the reps split the way Joshua trained then ("Body by Mark": 12 first, falling toward 6-8, even numbers) and
 * the average weight per rep on every set. Garmin's names are its own guesses: an explicit map turns them into
 * exercises, and fixes per day correct weights typed in the wrong unit.
 * @module garminSummaries
 */

const GRAMS_PER_LB = 453.59237

/**
 * A rep total split over sets: as even as it divides, the larger sets first, odd pairs moved to even numbers
 * (11, 11, 10 -> 12, 10, 10).
 * @param {number} reps
 * @param {number} sets
 * @returns {number[]}
 */
export const splitReps = (reps, sets) => {
  const base = Math.floor(reps / sets)
  const split = Array.from({ length: sets }, (_, index) => base + (index < reps % sets ? 1 : 0))
  for (let first = 0; first < split.length; first++) {
    if (split[first] % 2 === 0) continue
    const other = split.findIndex((value, index) => index > first && value % 2 === 1)
    if (other === -1) break
    split[first]++
    split[other]--
  }
  return split.sort((a, b) => b - a)
}

/**
 * Garmin's name for a summary exercise: its sub-category when it has one.
 * @param {{category: string, subCategory: (string|undefined)}} exercise
 * @returns {string} lower case, like 'incline_smith_machine_bench_press'
 */
export const garminName = exercise => String(exercise.subCategory || exercise.category || 'unknown').toLowerCase()

/**
 * One summary exercise as review set groups: one group a set, with the average weight in lbs (rounded to 0.5).
 * @param {Object} exercise - {sets, reps, volume}
 * @param {number} [factor] - 1, or 1 / 2.2046 when lbs were typed as kg
 * @returns {Array<Object>}
 */
export const garminGroups = (exercise, factor = 1) => {
  const weight = exercise.volume && exercise.reps
    ? Math.round(exercise.volume / exercise.reps / GRAMS_PER_LB * factor * 2) / 2
    : null
  const note = `from Garmin totals: reps split estimated${weight === null ? '' : ', weight is the average'}${factor === 1 ? '' : ', corrected from kg'}`
  return splitReps(exercise.reps, exercise.sets)
    .map(reps => ({ sets: 1, reps, seconds: null, weight, unit: weight === null ? null : 'lbs', note }))
}

/**
 * Garmin summaries as review sessions, in history-review's shape.
 * @param {Array<Object>} activities - summarizedActivitiesExport entries
 * @param {Object} options
 * @param {function(number): string} options.day - startTimeGmt -> local 'YYYY-MM-DD'
 * @param {string} options.before - only days before this
 * @param {Set<string>} options.skipDates - days that already have workouts (or another source)
 * @param {Object<string, string>} options.names - Garmin name -> exercise name, or 'skip'
 * @param {Object<string, Object<string, (number|Object)>>} [options.fixes] - date -> Garmin name -> a weight factor, or
 *   {factor, exercise, note} when that day's exercise was another one
 * @param {function(string): Object} options.match - exercise name -> {exerciseId, exercise, isNew}
 * @returns {{sessions: Array<Object>, unmapped: string[]}}
 */
export const garminSessions = (activities, { day, before, skipDates, names, fixes = {}, match }) => {
  const unmapped = new Set()
  const sessions = activities
    .filter(activity => activity.activityType === 'strength_training' && (activity.summarizedExerciseSets || []).length)
    .map(activity => ({ activity, date: day(activity.startTimeGmt) }))
    .filter(({ date }) => date < before && !skipDates.has(date))
    .sort((first, second) => first.activity.startTimeGmt - second.activity.startTimeGmt)
    .map(({ activity, date }) => ({
      date,
      activityId: `garmin-${activity.activityId}`,
      title: activity.name,
      flagged: [],
      lines: activity.summarizedExerciseSets.flatMap((exercise, line) => {
        const name = garminName(exercise)
        const fix = typeof fixes[date]?.[name] === 'number' ? { factor: fixes[date][name] } : fixes[date]?.[name] || {}
        const mapped = fix.exercise || names[name]
        if (!mapped) unmapped.add(name)
        if (!mapped || mapped === 'skip') return []
        const groups = garminGroups(exercise, fix.factor ?? 1).map(group => fix.note ? { ...group, note: `${fix.note}; ${group.note}` } : group)
        return [{ line, name, groups, source: 'garmin', ...match(mapped) }]
      })
    }))
    .filter(session => session.lines.length)
  return { sessions, unmapped: [...unmapped].sort() }
}
