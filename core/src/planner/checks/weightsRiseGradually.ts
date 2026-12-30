import { isAssisted } from '../../gym/isAssisted.ts'
import type { Load } from '../../gym/types.ts'
import { convertWeight } from '../../units/convertWeight.ts'
import { formatAmount } from '../../units/formatAmount.ts'
import { PHASE_PACE } from '../phasePace.ts'
import type { ContextExercise, ScheduleWeek } from '../types.ts'
import { EPSILON } from './epsilon.ts'
import { type TopWeight, topWeights } from './topWeights.ts'
import type { PlanError, PlanRule } from './types.ts'
import { weightText } from './weightText.ts'

/** What a week's weight is compared with, in the equipment's unit, and what an error calls it. */
type Baseline = { amount: number, label: string }

const startOf = ({ last, startingPoint }: ContextExercise, { unit }: Load, body: number): Baseline | null => {
  if (last?.weight) return { amount: convertWeight(last.weight.amount, last.weight.unit, unit), label: 'the last session' }
  if (last && body) return { amount: 0, label: 'the last session (no added weight)' }
  if (startingPoint) return { amount: convertWeight(startingPoint.weight.amount, startingPoint.weight.unit, unit), label: 'its starting point' }
  return null
}

/** What's wrong when an assisted machine helps too much less than before. */
const helpDrop = ({ exercise, load, weight }: TopWeight, before: Baseline): string | null => {
  const least = before.amount - load.step
  if (weight.amount >= least - EPSILON) return null
  return `${exercise.name} drops from ${formatAmount(before.amount)} to ${weightText(weight)} of counterweight after ${before.label}; ` +
    `at most one step (${formatAmount(load.step)}) less a week, so ${formatAmount(least)} ${load.unit} or more`
}

/** What's wrong when a weight goes up too much. `body` is the bodyweight that's lifted with it. */
const weightJump = ({ exercise, load, weight }: TopWeight, before: Baseline, body: number, week?: ScheduleWeek): string | null => {
  const { maxJump } = PHASE_PACE[week?.phase ?? 'maintain']
  const most = Math.max((body + before.amount) * (1 + maxJump) - body, before.amount + load.step)
  if (weight.amount <= most + EPSILON) return null
  return `${exercise.name} jumps from ${formatAmount(before.amount)} to ${weightText(weight)} after ${before.label}; ` +
    `at most ${formatAmount(most)} ${load.unit}${week ? ` in week ${String(week.week)}` : ''}`
}

/**
 * Each lift's top weight rises at most its phase's jump a week (10% in a bulk, 5% in a cut), or one step of its equipment when
 * that's more. It starts from the last session. A lighter week doesn't count: the climb goes on from the build week before it.
 * Going down is always fine.
 *
 * - An assisted machine goes the other way: at most one step less counterweight a week, since a share of a counterweight isn't
 *   a share of the effort. With no last session, it starts from the exercise's starting point.
 * - Added weight (a dip belt) climbs by the total, bodyweight and belt together. A last session without it counts as 0. When
 *   the bodyweight isn't known, the belt climbs on its own, and only from a last session that had it.
 */
export const weightsRiseGradually: PlanRule = ({ items }, { schedule, bodyweight }) => {
  const errors: PlanError[] = []
  for (const byWeek of topWeights(items).values()) {
    let before: Baseline | null | undefined
    for (const top of byWeek.values()) {
      const { path, weekIndex, exercise, load, weight } = top
      const body = !exercise.load && bodyweight ? convertWeight(bodyweight.amount, bodyweight.unit, load.unit) : 0
      if (before === undefined) before = startOf(exercise, load, body)
      if (weight.unit !== load.unit) continue // weightsFitEquipment reports it
      const week = schedule[weekIndex]
      const message = before && (isAssisted(load) ? helpDrop(top, before) : weightJump(top, before, body, week))
      if (message) errors.push({ path: `${path}.weight`, message })
      if (week?.kind !== 'lighter') before = { amount: weight.amount, label: `week ${String(weekIndex + 1)}` }
    }
  }
  return errors
}
