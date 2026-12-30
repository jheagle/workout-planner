/**
 * The code that checks a plan: the model proposes, these decide. Every error names the exact field
 * (`weeks[1].days[0].exercises[2].weight`) and what's wrong with it, so one fix round can hand the model the list,
 * and the evals grade plans by the same checks. LJS-2, 2026-11-26.
 *
 * How it reads: `checkPlan` lays the plan out flat once (every day and every exercise with its path), then runs
 * the rules in `PLAN_RULES`, one small function per rule, and collects their errors. The rules move to
 * core/src/planner/checks: a new one goes there, and in the list here (WP-64).
 * @module planChecks
 */

import { ACTIVITY_MUSCLE_GROUPS } from '#core/planner/activityMuscles.ts'
import { assistedRepsCapped } from '#core/planner/checks/assistedRepsCapped.ts'
import { daysAreTrainingDays } from '#core/planner/checks/daysAreTrainingDays.ts'
import { daysFitTheWeek } from '#core/planner/checks/daysFitTheWeek.ts'
import { daysHaveExercises } from '#core/planner/checks/daysHaveExercises.ts'
import { exercisesAreKnown } from '#core/planner/checks/exercisesAreKnown.ts'
import { goalLiftFirst } from '#core/planner/checks/goalLiftFirst.ts'
import { isPlan } from '#core/planner/checks/isPlan.ts'
import { layout } from '#core/planner/checks/layout.ts'
import { mustIncludesEveryWeek } from '#core/planner/checks/mustIncludesEveryWeek.ts'
import { repsWithinMax } from '#core/planner/checks/repsWithinMax.ts'
import { sessionsFitTheTime } from '#core/planner/checks/sessionsFitTheTime.ts'
import { sessionsStartRight } from '#core/planner/checks/sessionsStartRight.ts'
import { setsAndRepsInRange } from '#core/planner/checks/setsAndRepsInRange.ts'
import { weekdaysAreValid } from '#core/planner/checks/weekdaysAreValid.ts'
import { weeksAreNumbered } from '#core/planner/checks/weeksAreNumbered.ts'
import { weeksMatchGoal } from '#core/planner/checks/weeksMatchGoal.ts'
import { weightLoad } from '#core/planner/checks/weightLoad.ts'
import { weightsFitEquipment } from '#core/planner/checks/weightsFitEquipment.ts'
import { weightText } from '#core/planner/checks/weightText.ts'
import { LIMITS } from '#core/planner/checks/limits.ts'
import { PHASE_PACE } from '#core/planner/phasePace.ts'
import { convertWeight } from '#core/units/convertWeight.ts'
import { formatAmount } from '#core/units/formatAmount.ts'
import { isAssisted } from '#core/gym/isAssisted.ts'
import { roundToEquipment } from '#core/gym/roundToEquipment.ts'

const WEEKDAYS = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

// Weights compare with a little room for floating point (2.5 kg steps)
const EPSILON = 1e-6

const error = (path, message) => ({ path, message })

const muscleName = (context, muscleId) => {
  for (const exercise of context.exercises) {
    const muscle = exercise.muscles.find(row => row.muscleId === muscleId)
    if (muscle) return muscle.name
  }
  return muscleId
}

/**
 * Weighted sets per muscle per day: each exercise's sets times the muscle's share of it (3 sets of bench at 50%
 * triceps is 1.5 for triceps).
 * @returns {Map<string, Map<number, number>>} muscleId -> dayNumber -> weighted sets
 */
const weightedSetsByMuscleAndDay = items => {
  const totals = new Map()
  items.forEach(({ dayNumber, item, exercise }) => {
    const sets = Number.isInteger(item.sets) ? item.sets : 0
    exercise.muscles.forEach(({ muscleId, share }) => {
      if (!totals.has(muscleId)) totals.set(muscleId, new Map())
      const byDay = totals.get(muscleId)
      byDay.set(dayNumber, (byDay.get(dayNumber) || 0) + sets * share / 100)
    })
  })
  return totals
}

/**
 * Weighted sets per muscle group per day (a group's muscles added up: upper and lower chest are Pectorals).
 * @returns {Map<string, Map<number, number>>} groupId -> dayNumber -> weighted sets
 */
const weightedSetsByGroupAndDay = items => {
  const totals = new Map()
  items.forEach(({ dayNumber, item, exercise }) => {
    const sets = Number.isInteger(item.sets) ? item.sets : 0
    exercise.muscles.forEach(({ groupId, share }) => {
      if (!totals.has(groupId)) totals.set(groupId, new Map())
      const byDay = totals.get(groupId)
      byDay.set(dayNumber, (byDay.get(dayNumber) || 0) + sets * share / 100)
    })
  })
  return totals
}

// 'Pectorals' for the group of 'Pectorals: Upper chest'
const groupName = (context, groupId) => {
  for (const exercise of context.exercises) {
    const muscle = exercise.muscles.find(row => row.groupId === groupId)
    if (muscle) return muscle.name.split(': ')[0]
  }
  return groupId
}

/** All the sets planned in each week, by week index. */
const setsByWeek = (items, weekCount) => {
  const totals = Array(weekCount).fill(0)
  items.forEach(({ weekIndex, item }) => {
    if (weekIndex < weekCount && Number.isInteger(item.sets)) totals[weekIndex] += item.sets
  })
  return totals
}

/**
 * How much harder one weight is than another on this equipment: the difference in weight, turned around on an
 * assisted machine (less counterweight is harder). Positive: `weight` is harder than `than`.
 */
const harderBy = (equipment, weight, than) => isAssisted(equipment) ? than - weight : weight - than

/**
 * The hardest entry of each loaded lift in each week (the heaviest, or on an assisted machine the least
 * counterweight): exerciseId -> weekIndex -> entry.
 */
const topWeights = items => {
  const tops = new Map()
  items.filter(({ item, exercise }) => weightLoad(exercise) && item.weight).forEach(entry => {
    if (!tops.has(entry.exercise.id)) tops.set(entry.exercise.id, new Map())
    const byWeek = tops.get(entry.exercise.id)
    const top = byWeek.get(entry.weekIndex)
    if (!top || harderBy(weightLoad(entry.exercise), entry.item.weight.amount, top.item.weight.amount) > 0) byWeek.set(entry.weekIndex, entry)
  })
  return tops
}

/** The index of the last build week before this one, or -1. */
const buildWeekBefore = (schedule, weekIndex) => {
  for (let index = weekIndex - 1; index >= 0; index--) {
    if (schedule[index].kind === 'build') return index
  }
  return -1
}

/* ------------------------------------------------------------------------------------------------------------------
 * The rules about weeks and progress: each takes (layout, context) and returns its errors
 * ---------------------------------------------------------------------------------------------------------------- */

/** No muscle gets more than the weekly limit of weighted sets in any week. */
const weeklySetsPerMuscle = ({ items }, context) => {
  const errors = []
  for (const [muscleId, byDay] of weightedSetsByMuscleAndDay(items)) {
    for (let week = 0; week < context.goal.weeks; week++) {
      const total = [...byDay].filter(([day]) => Math.ceil(day / 7) - 1 === week).reduce((sum, [, sets]) => sum + sets, 0)
      if (total > LIMITS.maxWeeklySets + EPSILON) {
        errors.push(error(`weeks[${week}]`, `${muscleName(context, muscleId)} gets ${formatAmount(total)} weighted sets; at most ${LIMITS.maxWeeklySets} a week`))
      }
    }
  }
  return errors
}

/** A muscle worked hard one day gets the next day off from hard work (also from a Sunday into the next Monday). */
const restBetweenHardDays = ({ items }, context) => {
  const errors = []
  for (const [muscleId, byDay] of weightedSetsByMuscleAndDay(items)) {
    const hardDays = [...byDay].filter(([, sets]) => sets >= LIMITS.hardDaySets).map(([day]) => day).sort((first, second) => first - second)
    hardDays.slice(1).forEach((day, index) => {
      if (day - hardDays[index] >= LIMITS.minDaysBetweenHardDays) return
      const week = Math.ceil(day / 7) - 1
      errors.push(error(`weeks[${week}]`, `${muscleName(context, muscleId)} is worked hard (${LIMITS.hardDaySets}+ weighted sets) on two days in a row ` +
        `(day ${day - week * 7}); leave a day between`))
    })
  }
  return errors
}

/**
 * When the profile asks for it, every muscle group the gym's exercises work gets at least one weighted set on that
 * many days of each week (the test week is left out: it's for the test).
 */
const musclesWorkedEnoughDays = ({ weeks, items }, context) => {
  const days = context.profile.minDaysPerMuscle
  if (!days || weeks.length !== context.schedule.length) return []
  const groups = [...new Set(context.exercises.flatMap(exercise => exercise.muscles.map(({ groupId }) => groupId)))].sort()
  const byGroup = weightedSetsByGroupAndDay(items)
  const errors = []
  context.schedule.forEach(({ kind }, weekIndex) => {
    if (kind === 'test') return
    groups.forEach(groupId => {
      const worked = [...(byGroup.get(groupId) || new Map())]
        .filter(([day, sets]) => Math.ceil(day / 7) - 1 === weekIndex && sets >= LIMITS.workedDaySets - EPSILON).length
      if (worked < days) {
        errors.push(error(`weeks[${weekIndex}]`, `${groupName(context, groupId)} is worked on ${worked} day${worked === 1 ? '' : 's'}; ` +
          `every muscle group needs ${LIMITS.workedDaySets}+ weighted set on ${days} days a week`))
      }
    })
  })
  return errors
}

/**
 * Other training (a run on Wednesday) starts recovered: the muscle groups it uses aren't worked hard that day or the
 * day before.
 */
const otherTrainingRested = ({ weeks, items }, context) => {
  const events = (context.profile.otherTraining || []).filter(({ activity }) => ACTIVITY_MUSCLE_GROUPS[activity])
  if (!events.length) return []
  const byGroup = weightedSetsByGroupAndDay(items)
  const errors = []
  weeks.forEach((week, weekIndex) => events.forEach(({ dayOfWeek, activity }) => {
    const eventDay = weekIndex * 7 + dayOfWeek
    ACTIVITY_MUSCLE_GROUPS[activity].forEach(groupId => {
      const byDay = byGroup.get(groupId)
      if (!byDay) return
      ;[eventDay - 1, eventDay].forEach(day => {
        const sets = byDay.get(day) || 0
        if (sets < LIMITS.hardDaySets) return
        const dayWeek = Math.ceil(day / 7) - 1
        const when = day === eventDay ? 'the same day' : 'the day before'
        errors.push(error(`weeks[${dayWeek}]`, `${groupName(context, groupId)} is worked hard on ${WEEKDAYS[day - dayWeek * 7]} ` +
          `(${formatAmount(sets)} weighted sets), ${when} the ${WEEKDAYS[dayOfWeek]} ${activity}; keep it under ${LIMITS.hardDaySets} then`))
      })
    })
  }))
  return errors
}

/**
 * Each lift's top weight rises at most its phase's jump a week (10% in a bulk, 5% in a cut; or one step of its
 * equipment, when that's more), starting from its last logged session. A lighter week isn't the baseline for the
 * week after it: the climb carries on from the build week before. Dropping is always fine.
 *
 * An assisted machine climbs the other way: its counterweight drops at most one step a week (a share of a
 * counterweight isn't a share of the effort), and more help is always fine. With no last session, it starts from
 * its starting point (the counterweight from bodyweight and rep max).
 *
 * Added weight (a dip belt) climbs by the total: bodyweight plus the belt rises at most the phase's jump (or one
 * step), from the last session, which counts as no added weight when it had none. Without a bodyweight, only from a
 * last session with added weight, by the belt alone.
 */
const weightsRiseGradually = ({ items }, { schedule, bodyweight }) => {
  const errors = []
  for (const byWeek of topWeights(items).values()) {
    const { exercise } = byWeek.values().next().value
    const equipment = weightLoad(exercise)
    const last = exercise.last && exercise.last.weight
    const added = !exercise.load
    // Bodyweight under the belt, in the belt's unit; 0 leaves the belt to climb on its own
    const body = added && bodyweight ? convertWeight(bodyweight.amount, bodyweight.unit, equipment.unit) : 0
    let previous = last ? { amount: convertWeight(last.amount, last.unit, equipment.unit), label: 'the last session' } : null
    if (!previous && added && exercise.last && body) previous = { amount: 0, label: 'the last session (no added weight)' }
    if (!previous && exercise.startingPoint) {
      const start = exercise.startingPoint.weight
      previous = { amount: convertWeight(start.amount, start.unit, equipment.unit), label: 'its starting point' }
    }
    ;[...byWeek.keys()].sort((first, second) => first - second).forEach(weekIndex => {
      const { path, item } = byWeek.get(weekIndex)
      if (item.weight.unit !== equipment.unit) return // weightsFitEquipment reports it
      const week = schedule[weekIndex]
      const { maxJump } = PHASE_PACE[week ? week.phase : 'maintain']
      if (isAssisted(equipment)) {
        const least = previous && previous.amount - equipment.step
        if (previous && item.weight.amount < least - EPSILON) {
          errors.push(error(`${path}.weight`, `${exercise.name} drops from ${formatAmount(previous.amount)} to ${weightText(item.weight)} ` +
            `of counterweight after ${previous.label}; at most one step (${formatAmount(equipment.step)}) less a week, so ${formatAmount(least)} ${equipment.unit} or more`))
        }
        if (!week || week.kind !== 'lighter') previous = { amount: item.weight.amount, label: `week ${weekIndex + 1}` }
        return
      }
      const allowed = previous && Math.max((body + previous.amount) * (1 + maxJump) - body, previous.amount + equipment.step)
      if (previous && item.weight.amount > allowed + EPSILON) {
        errors.push(error(`${path}.weight`, `${exercise.name} jumps from ${formatAmount(previous.amount)} to ${weightText(item.weight)} ` +
          `after ${previous.label}; at most ${formatAmount(allowed)} ${equipment.unit}${week ? ` in week ${weekIndex + 1}` : ''}`))
      }
      if (!week || week.kind !== 'lighter') previous = { amount: item.weight.amount, label: `week ${weekIndex + 1}` }
    })
  }
  return errors
}

/**
 * A lighter week has at most 60% of the sets of the build week before it, and no lift harder than in that week (not
 * heavier, or on an assisted machine not less counterweight). The taper week has at most 70% of the sets (its weights
 * follow the usual climb).
 */
const lighterWeeksAreLighter = ({ weeks, items }, { schedule }) => {
  if (weeks.length !== schedule.length) return [] // weeksMatchGoal reports it
  const sets = setsByWeek(items, weeks.length)
  const tops = topWeights(items)
  const errors = []
  schedule.forEach(({ kind }, weekIndex) => {
    if (kind !== 'lighter' && kind !== 'taper') return
    const before = buildWeekBefore(schedule, weekIndex)
    if (before < 0) return
    const share = kind === 'lighter' ? LIMITS.lighterSetsShare : LIMITS.taperSetsShare
    const most = Math.floor(sets[before] * share + EPSILON)
    if (sets[weekIndex] > most) {
      errors.push(error(`weeks[${weekIndex}]`, `week ${weekIndex + 1} is a ${kind} week: at most ${most} sets ` +
        `(${Math.round(share * 100)}% of week ${before + 1}'s ${sets[before]}); it has ${sets[weekIndex]}`))
    }
    if (kind !== 'lighter') return
    for (const byWeek of tops.values()) {
      const entry = byWeek.get(weekIndex)
      const build = byWeek.get(before)
      if (entry && build && entry.item.weight.unit === build.item.weight.unit &&
        harderBy(weightLoad(entry.exercise), entry.item.weight.amount, build.item.weight.amount) > EPSILON) {
        const assisted = isAssisted(weightLoad(entry.exercise))
        errors.push(error(`${entry.path}.weight`, `${entry.exercise.name} is ${assisted ? 'harder (less counterweight)' : 'heavier'} than in week ${before + 1} ` +
          `(${weightText(build.item.weight)}); a lighter week keeps it there or ${assisted ? 'above' : 'below'}`))
      }
    }
  })
  return errors
}

/** The last week tests the goal: its lift for the goal's reps, at the goal's weight (rounded to the equipment) or more. */
const lastWeekTestsGoal = ({ weeks, items }, { goal, exercises }) => {
  const exercise = exercises.find(row => row.id === goal.exerciseId)
  // A plan of the wrong length is already an error, and an unplannable goal is checkGoal's
  if (weeks.length !== goal.weeks || !exercise) return []
  const lastWeek = weeks.length - 1
  const load = weightLoad(exercise)
  const target = load ? roundToEquipment(goal.weight, load) : null
  const heavyEnough = weight => !target || (weight && weight.unit === target.unit && weight.amount >= target.amount - EPSILON)
  const tested = items.some(({ weekIndex, item, exercise: planned }) =>
    weekIndex === lastWeek && planned.id === exercise.id && item.reps >= goal.reps && heavyEnough(item.weight))
  return tested
    ? []
    : [error(`weeks[${lastWeek}]`, `the last week must test the goal: ${exercise.name} for ${goal.reps} reps${target ? ` at ${weightText(target)} or more` : ''}`)]
}

/**
 * The goal lift keeps climbing: its top weight stays the same for at most 2 build weeks in a row (lighter and taper
 * weeks break the run). Catches plans that reach the goal weight early and then sit there.
 */
const goalLiftKeepsClimbing = ({ weeks, items }, { goal, schedule }) => {
  if (weeks.length !== schedule.length) return [] // weeksMatchGoal reports it
  const byWeek = topWeights(items).get(goal.exerciseId)
  if (!byWeek) return []
  const errors = []
  let run = []
  const close = () => {
    if (run.length > LIMITS.maxBuildWeeksAtTop) {
      const { path, item } = byWeek.get(run[run.length - 1])
      errors.push(error(`${path}.weight`, `${item.weight ? weightText(item.weight) : 'the same weight'} is the top weight of the goal lift for ` +
        `${run.length} build weeks in a row (weeks ${run.map(index => index + 1).join(', ')}); at most ${LIMITS.maxBuildWeeksAtTop}, so spread the climb over the weeks`))
    }
    run = []
  }
  schedule.forEach(({ kind }, weekIndex) => {
    const entry = byWeek.get(weekIndex)
    if (kind !== 'build' || !entry) return close()
    const last = run.length && byWeek.get(run[run.length - 1]).item.weight
    if (run.length && !(last.unit === entry.item.weight.unit && Math.abs(last.amount - entry.item.weight.amount) < EPSILON)) close()
    run.push(weekIndex)
  })
  close()
  return errors
}

/**
 * When the goal lift is on more than one day of a build week, the days aren't copies: they differ in weight, sets or
 * reps (a heavier day and a lighter or higher-rep day).
 */
const goalLiftDaysDiffer = ({ weeks, items }, { goal, schedule }) => {
  if (weeks.length !== schedule.length) return []
  const errors = []
  schedule.forEach(({ kind }, weekIndex) => {
    if (kind !== 'build') return
    const byDay = new Map()
    items.filter(entry => entry.weekIndex === weekIndex && entry.exercise.id === goal.exerciseId).forEach(({ dayNumber, item }) => {
      const text = `${item.sets}x${item.reps}@${item.weight ? `${item.weight.amount}${item.weight.unit}` : '-'}`
      byDay.set(dayNumber, [...(byDay.get(dayNumber) || []), text].sort().join(' '))
    })
    if (byDay.size > 1 && new Set(byDay.values()).size === 1) {
      errors.push(error(`weeks[${weekIndex}]`, `the goal lift is the same on every day of week ${weekIndex + 1} (${[...byDay.values()][0]}); ` +
        'make the days differ, e.g. one heavier and one lighter or with more reps'))
    }
  })
  return errors
}

/**
 * Every rule a plan must pass, in the order their errors are listed: the plan's shape, then each exercise, then
 * each session and week, then progress over the weeks.
 */
export const PLAN_RULES = [
  weeksMatchGoal,
  weeksAreNumbered,
  daysFitTheWeek,
  weekdaysAreValid,
  daysAreTrainingDays,
  daysHaveExercises,
  sessionsStartRight,
  goalLiftFirst,
  exercisesAreKnown,
  setsAndRepsInRange,
  repsWithinMax,
  assistedRepsCapped,
  weightsFitEquipment,
  sessionsFitTheTime,
  mustIncludesEveryWeek,
  weeklySetsPerMuscle,
  restBetweenHardDays,
  musclesWorkedEnoughDays,
  otherTrainingRested,
  weightsRiseGradually,
  lighterWeeksAreLighter,
  goalLiftKeepsClimbing,
  goalLiftDaysDiffer,
  lastWeekTestsGoal
]

/**
 * Every problem with a plan, or none.
 * @param {Plan} plan
 * @param {PlanContext} context
 * @returns {PlanError[]}
 */
export const checkPlan = (plan, context) => Object.values(checkPlanByRule(plan, context)).flat()

/**
 * Every problem with a plan, by the rule that found it (every rule is listed, with no errors when it passes): the
 * evals count which rules a model breaks most.
 * @param {Plan} plan
 * @param {PlanContext} context
 * @returns {Object<string, PlanError[]>}
 */
export const checkPlanByRule = (plan, context) => {
  if (!isPlan(plan)) return { hasPlanShape: [error('', 'it doesn\'t have the shape of a plan: weeks, with days, with exercises')] }
  const planLayout = layout(plan, context)
  return Object.fromEntries(PLAN_RULES.map(rule => [rule.name, rule(planLayout, context)]))
}
