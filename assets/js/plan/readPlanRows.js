/**
 * Every row a plan's context needs, read whole (joined in code, as reads.js does).
 * @param {Function} query - json-fs-query's
 * @returns {Promise<PlanRows>}
 */
export const readPlanRows = async query => {
  const [[muscles], [equipment], [exercises], [exerciseMuscle], [exerciseEquipment], [workouts]] = await Promise.all([
    query('read muscles'),
    query('read equipment'),
    query('read exercises'),
    query('read exercise_muscle'),
    query('read exercise_equipment'),
    query('read workouts')
  ])
  // body_weights comes with a migration (WP-9): a database from before it has none yet
  const [bodyWeights] = await query('read body_weights').catch(() => [[]])
  return { muscles, equipment, exercises, exerciseMuscle, exerciseEquipment, workouts, bodyWeights }
}
