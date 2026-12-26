/**
 * Importing the entries copied off the phone (scripts/import-entries.js, WP-72): one workouts row per entry.
 * A row keeps the _id the phone gave the entry, so an import knows which ones are stored already.
 * @module entryImport
 */

const fieldsOf = entry => ({
  _id: entry._id,
  exercise_id: entry.exercise_id,
  date: entry.date,
  type: entry.type,
  saved_at: entry.saved_at,
  sets: entry.sets,
  reps: entry.reps,
  seconds: entry.seconds,
  rir: entry.rir,
  weight: entry.weight ? String(entry.weight.amount) : undefined,
  unit: entry.weight ? entry.weight.unit : undefined
})

const isSame = (row, stored) => Object.entries(row).every(([field, value]) => (value ?? null) === (stored[field] ?? null))

/**
 * Add the entries that aren't stored yet, after the day's other workouts and in the order they were logged. One
 * already stored is skipped; if it was changed on the phone since, it's reported and the stored row stays as it is.
 * @param {function(string): Promise<Array>} query
 * @param {function(*): string} quote
 * @param {Array<Object>} entries - textToEntries' entries
 * @param {Object} [options]
 * @param {Array<Object>} [options.exercises] - the ones the user added on the phone, from textToEntries. Those the entries
 *   use are added too, with the _id they have on the phone. So are the muscles picked for them, unless the database has
 *   some for that exercise
 * @param {boolean} [options.dryRun] - only report, change nothing
 * @returns {Promise<{added: Array<Object>, skipped: number, changed: Array<Object>, newExercises: Array<Object>, newMuscles: Array<Object>}>} rows, each with its
 *   exercise's name, the exercises added, and the exercise_muscle rows added
 * @throws when an entry's exercise isn't in the database or the text, a muscle isn't in the database, or a new one has the name of another: then nothing
 *   is added
 */
export const importEntries = async (query, quote, entries, { exercises = [], dryRun = false } = {}) => {
  const [[known], [workouts], [muscles], [links]] = await Promise.all(['exercises', 'workouts', 'muscles', 'exercise_muscle'].map(record => query(`read ${record}`)))
  const names = new Map(known.map(exercise => [exercise._id, exercise.name]))
  const used = new Set(entries.map(entry => entry.exercise_id))
  const newExercises = exercises.filter(({ _id }) => used.has(_id) && !names.has(_id))
  const taken = new Set(known.map(({ name }) => name.toLowerCase()))
  const doubles = newExercises.filter(({ name }) => taken.has(name.toLowerCase()))
  if (doubles.length) throw new Error(`Nothing was added: the database has another exercise named ${doubles.map(({ name }) => name).join(', ')}`)
  for (const { _id, name } of newExercises) names.set(_id, name)
  const unknown = entries.filter(entry => !names.has(entry.exercise_id))
  if (unknown.length) throw new Error(`Not in the database, so nothing was added: exercise ${unknown.map(entry => entry.exercise_id).join(', ')}`)

  const linked = new Set(links.map(link => link.exercise_id))
  const newMuscles = exercises
    .filter(({ _id }) => used.has(_id) && !linked.has(_id))
    .flatMap(({ _id, muscles: worked = [] }) => worked.map(muscle => ({ exercise_id: _id, muscle_id: muscle._id, muscle_rank: muscle.rank })))
  const muscleIds = new Set(muscles.map(({ _id }) => _id))
  const unknownMuscles = newMuscles.filter(({ muscle_id: id }) => !muscleIds.has(id))
  if (unknownMuscles.length) throw new Error(`Not in the database, so nothing was added: muscle ${unknownMuscles.map(({ muscle_id: id }) => id).join(', ')}`)

  const stored = new Map(workouts.map(row => [row._id, row]))
  const nextOrder = new Map()
  for (const { date, order } of workouts) nextOrder.set(date, Math.max(nextOrder.get(date) ?? 0, order + 1))

  const added = []
  const changed = []
  let skipped = 0
  for (const entry of entries.toSorted((a, b) => a.order - b.order)) {
    const row = fieldsOf(entry)
    const name = names.get(row.exercise_id)
    const before = stored.get(row._id)
    if (before) {
      if (isSame(row, before)) skipped++
      else changed.push({ ...row, name })
      continue
    }
    const order = nextOrder.get(row.date) ?? 0
    nextOrder.set(row.date, order + 1)
    stored.set(row._id, row)
    added.push({ ...row, order, name })
  }
  // First, so a workout never points at an exercise that isn't there
  if (newExercises.length && !dryRun) {
    await query(`insert exercises values ${newExercises.map(({ _id, name }) => `(_id = ${quote(_id)}, name = ${quote(name)}, custom = true)`).join(', ')}`)
  }
  if (newMuscles.length && !dryRun) {
    await query(`insert exercise_muscle values ${newMuscles.map(link => `(exercise_id = ${quote(link.exercise_id)}, muscle_id = ${quote(link.muscle_id)}, muscle_rank = ${link.muscle_rank})`).join(', ')}`)
  }
  if (added.length && !dryRun) {
    const values = added.map(({ name, ...row }) => `(${Object.entries(row)
      .filter(([, value]) => value !== undefined)
      .map(([field, value]) => `${field} = ${typeof value === 'number' ? value : quote(value)}`)
      .join(', ')})`)
    await query(`insert workouts values ${values.join(', ')}`)
  }
  return { added, skipped, changed, newExercises, newMuscles }
}
