/**
 * Importing past workouts from a reviewed file (scripts/history-review.js, WP-11): one workouts row per set group,
 * marked with its source. Exercises the review matched to a new name are created first (name and description only:
 * their muscles are mapped later). A date that already has workouts is left alone, so the import never doubles a
 * day and can be run again.
 * @module historyImport
 */

/**
 * The workouts rows a review stands for, without touching the database.
 * @param {Object} review - history-review's JSON: {sessions: [{date, lines: [{name, groups, exerciseId, exercise, isNew, skip}]}]}
 * @param {Map<string, string>} idsByName - exercise name -> id, the new exercises included
 * @param {Object} [options]
 * @param {Set<string>} [options.existingDates] - dates that already have workouts: skipped
 * @param {string} [options.source]
 * @returns {{rows: Array<Object>, skippedDates: string[], unmapped: Array<{date: string, name: string}>}}
 */
export const historyRows = (review, idsByName, { existingDates = new Set(), source = 'strava' } = {}) => {
  const rows = []
  const skippedDates = new Set()
  const unmapped = []
  const orderByDate = new Map()
  for (const session of review.sessions) {
    if (existingDates.has(session.date)) {
      skippedDates.add(session.date)
      continue
    }
    for (const line of session.lines) {
      if (line.skip) continue
      const exerciseId = line.exerciseId || idsByName.get(line.exercise)
      if (!exerciseId) {
        unmapped.push({ date: session.date, name: line.name })
        continue
      }
      for (const group of line.groups) {
        // A model-read group with neither reps nor a time has nothing to log (the checks flag these now)
        if (group.reps === null && group.seconds === null) continue
        const order = orderByDate.get(session.date) || 0
        orderByDate.set(session.date, order + 1)
        rows.push({
          exercise_id: String(exerciseId),
          date: session.date,
          order,
          sets: group.sets,
          reps: group.reps ?? undefined,
          seconds: group.seconds ?? undefined,
          weight: group.weight === null || group.weight === undefined ? undefined : String(group.weight),
          unit: group.weight === null || group.weight === undefined ? undefined : group.unit,
          note: group.note || '',
          source
        })
      }
    }
  }
  return { rows, skippedDates: [...skippedDates], unmapped }
}

// An insert's `(field = value, ...)`, leaving out fields with no value
const values = (row, quote) => `(${Object.entries(row)
  .filter(([, value]) => value !== undefined && value !== null)
  .map(([field, value]) => `${field} = ${typeof value === 'number' ? value : quote(String(value))}`)
  .join(', ')})`

/**
 * Create the new exercises the review uses, then insert its rows.
 * @param {function(string): Promise<Array>} query
 * @param {function(*): string} quote
 * @param {Object} review
 * @param {Array<{name: string, description: string}>} newExercises
 * @param {Object} [options] - source
 * @returns {Promise<{created: string[], inserted: number, skippedDates: string[], unmapped: Array<Object>}>}
 */
export const importHistory = async (query, quote, review, newExercises, { source = 'strava' } = {}) => {
  const [[exercises], [workouts]] = await Promise.all([query('read exercises'), query('read workouts')])
  const idsByName = new Map(exercises.map(exercise => [exercise.name, String(exercise._id)]))
  const used = new Set(review.sessions.flatMap(session => session.lines.filter(line => line.isNew).map(line => line.exercise)))
  const created = []
  for (const { name, description } of newExercises) {
    if (!used.has(name) || idsByName.has(name)) continue
    const [[exercise]] = await query(`insert exercises values name = ${quote(name)}, description = ${quote(description)}`)
    idsByName.set(name, String(exercise._id))
    created.push(name)
  }
  const { rows, skippedDates, unmapped } = historyRows(review, idsByName, { existingDates: new Set(workouts.map(row => row.date)), source })
  if (rows.length) await query(`insert workouts values ${rows.map(row => values(row, quote)).join(', ')}`)
  return { created, inserted: rows.length, skippedDates, unmapped }
}
