/**
 * Saving an accepted plan: the plan's weeks become dated rows in planned_workouts, one per exercise, under one row in
 * plans. Only a plan that passed every check is saved (generatePlan's status 'ok'); a newer plan replaces the active
 * one, so the page always shows a single plan.
 * @module savePlan
 */
import { localDate } from '#core/dates/localDate.ts'
import { parseDate } from '#core/dates/parseDate.ts'

/**
 * The date of a plan day: its week's Monday plus the day of the week (1 is Monday).
 * @param {string} monday - 'YYYY-MM-DD'
 * @param {number} dayOfWeek - 1 to 7
 * @returns {string} 'YYYY-MM-DD'
 */
export const dayDate = (monday, dayOfWeek) => {
  const date = parseDate(monday)
  if (!date) throw new Error(`Not a date: ${monday}`)
  date.setDate(date.getDate() + dayOfWeek - 1)
  return localDate(date)
}

/**
 * The rows a plan saves as, without touching the database.
 * @param {Object} options
 * @param {{summary: string, weeks: Array}} options.plan - a plan that passed the checks (ProposedPlan in core)
 * @param {Array<{week: number, startDate: string, kind: string}>} options.schedule - the plan context's schedule
 * @param {{exerciseId: string, weight: {amount: number, unit: string}, reps: number}} options.goal
 * @param {string} [options.model] - which model wrote it
 * @param {string} [options.created] - 'YYYY-MM-DD', today by default
 * @returns {{plan: Object, workouts: Array<Object>}} the plans row, and planned_workouts rows without plan_id (their
 * equipment_id is still the equipment's key, as the plan names it; savePlan stores its id)
 */
export const planRows = ({ plan, schedule, goal, model, created = localDate() }) => {
  const weeks = new Map(schedule.map(week => [week.week, week]))
  const workouts = []
  plan.weeks.forEach(({ week, days }) => {
    const scheduled = weeks.get(week)
    if (!scheduled) throw new Error(`Week ${week} is not in the schedule`)
    days.forEach(({ dayOfWeek, exercises }) => {
      const date = dayDate(scheduled.startDate, dayOfWeek)
      exercises.forEach((exercise, order) => {
        workouts.push({
          date,
          week,
          kind: scheduled.kind,
          exercise_id: String(exercise.exerciseId),
          equipment_id: exercise.equipmentId === null ? undefined : String(exercise.equipmentId),
          sets: exercise.sets,
          reps: exercise.reps,
          weight: exercise.weight ? String(exercise.weight.amount) : undefined,
          unit: exercise.weight ? exercise.weight.unit : undefined,
          order
        })
      })
    })
  })
  return {
    plan: {
      created,
      status: 'active',
      start_date: schedule[0].startDate,
      weeks: schedule.length,
      goal_exercise_id: String(goal.exerciseId),
      goal_weight: String(goal.weight.amount),
      goal_unit: goal.weight.unit,
      goal_reps: goal.reps,
      summary: plan.summary,
      model
    },
    workouts
  }
}

// An insert's `(field = value, ...)`, leaving out fields with no value
const values = (row, quote) => `(${Object.entries(row)
  .filter(([, value]) => value !== undefined && value !== null)
  .map(([field, value]) => `${field} = ${typeof value === 'number' ? value : quote(String(value))}`)
  .join(', ')})`

/**
 * Save a plan: the active plan (if any) becomes 'replaced', then the new plan and its workouts are written.
 * @param {function(string): Promise<Array>} query - json-fs-query's query, configured for the database
 * @param {function(*): string} quote - json-fs-query's quote
 * @param {Object} options - as planRows
 * @returns {Promise<{plan: Object, workouts: number, replaced: number}>}
 */
export const savePlan = async (query, quote, options) => {
  const rows = planRows(options)
  // The plan names equipment by key (barbell); a planned workout stores the equipment's id (WP-60)
  const [equipment] = await query('read equipment')
  const equipmentIds = new Map(equipment.map(item => [item.key, item._id]))
  const workouts = rows.workouts.map(row => {
    if (row.equipment_id === undefined) return row
    const equipmentId = equipmentIds.get(row.equipment_id)
    if (!equipmentId) throw new Error(`No equipment with the key ${row.equipment_id}`)
    return { ...row, equipment_id: equipmentId }
  })
  const [active] = await query("read plans where status = 'active'")
  for (const old of active) {
    await query(`update plans set status = 'replaced' where _id = ${quote(String(old._id))}`)
  }
  const [[saved]] = await query(`insert plans values ${values(rows.plan, quote)}`)
  const planId = String(saved._id)
  await query(`insert planned_workouts values ${workouts.map(row => values({ plan_id: planId, ...row }, quote)).join(', ')}`)
  return { plan: saved, workouts: workouts.length, replaced: active.length }
}
