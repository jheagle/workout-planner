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
 * @param {boolean} [options.dryRun] - only report, change nothing
 * @returns {Promise<{added: Array<Object>, skipped: number, changed: Array<Object>}>} rows, each with its exercise's name
 * @throws when an entry's exercise isn't in the database: then nothing is added
 */
export const importEntries = async (query, quote, entries, { dryRun = false } = {}) => {
  const [[exercises], [workouts]] = await Promise.all([query('read exercises'), query('read workouts')])
  const names = new Map(exercises.map(exercise => [exercise._id, exercise.name]))
  const unknown = entries.filter(entry => !names.has(entry.exercise_id))
  if (unknown.length) throw new Error(`Not in the database, so nothing was added: exercise ${unknown.map(entry => entry.exercise_id).join(', ')}`)

  const stored = new Map(workouts.map(row => [row._id, row]))
  const nextOrder = new Map()
  for (const { date, order } of workouts) nextOrder.set(date, Math.max(nextOrder.get(date) ?? 0, order + 1))

  const added = []
  const changed = []
  let skipped = 0
  for (const entry of entries.toSorted((a, b) => a.order - b.order)) {
    const row = fieldsOf(entry)
    const name = names.get(row.exercise_id)
    const known = stored.get(row._id)
    if (known) {
      if (isSame(row, known)) skipped++
      else changed.push({ ...row, name })
      continue
    }
    const order = nextOrder.get(row.date) ?? 0
    nextOrder.set(row.date, order + 1)
    stored.set(row._id, row)
    added.push({ ...row, order, name })
  }
  if (added.length && !dryRun) {
    const values = added.map(({ name, ...row }) => `(${Object.entries(row)
      .filter(([, value]) => value !== undefined)
      .map(([field, value]) => `${field} = ${typeof value === 'number' ? value : quote(value)}`)
      .join(', ')})`)
    await query(`insert workouts values ${values.join(', ')}`)
  }
  return { added, skipped, changed }
}
