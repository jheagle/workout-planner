import { assistedRepsCapped } from './assistedRepsCapped.ts'
import { daysAreTrainingDays } from './daysAreTrainingDays.ts'
import { daysFitTheWeek } from './daysFitTheWeek.ts'
import { daysHaveExercises } from './daysHaveExercises.ts'
import { exercisesAreKnown } from './exercisesAreKnown.ts'
import { goalLiftDaysDiffer } from './goalLiftDaysDiffer.ts'
import { goalLiftFirst } from './goalLiftFirst.ts'
import { goalLiftKeepsClimbing } from './goalLiftKeepsClimbing.ts'
import { lastWeekTestsGoal } from './lastWeekTestsGoal.ts'
import { lighterWeeksAreLighter } from './lighterWeeksAreLighter.ts'
import { musclesWorkedEnoughDays } from './musclesWorkedEnoughDays.ts'
import { mustIncludesEveryWeek } from './mustIncludesEveryWeek.ts'
import { otherTrainingRested } from './otherTrainingRested.ts'
import { repsWithinMax } from './repsWithinMax.ts'
import { restBetweenHardDays } from './restBetweenHardDays.ts'
import { sessionsFitTheTime } from './sessionsFitTheTime.ts'
import { sessionsStartRight } from './sessionsStartRight.ts'
import { setsAndRepsInRange } from './setsAndRepsInRange.ts'
import type { PlanRule } from './types.ts'
import { weekdaysAreValid } from './weekdaysAreValid.ts'
import { weeklySetsPerMuscle } from './weeklySetsPerMuscle.ts'
import { weeksAreNumbered } from './weeksAreNumbered.ts'
import { weeksMatchGoal } from './weeksMatchGoal.ts'
import { weightsFitEquipment } from './weightsFitEquipment.ts'
import { weightsRiseGradually } from './weightsRiseGradually.ts'

/**
 * Every rule a plan must pass, by name. Their order is the order of the errors: the plan's shape, each exercise, each session
 * and week, then progress over the weeks. A new rule goes here too.
 */
export const PLAN_RULES: Record<string, PlanRule> = {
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
}
