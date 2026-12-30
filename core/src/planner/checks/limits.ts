/**
 * What a plan may be. Starting points, to tune from real plans. How fast weights may climb depends on the phase, so that's in
 * PHASE_PACE.
 */
export const LIMITS = {
  minWeeks: 4,
  maxWeeks: 12,
  maxGoalReps: 20,
  minSets: 1,
  maxSets: 8,
  minReps: 1,
  maxReps: 30,
  /** One set with its rest. */
  minutesPerSet: 2.5,
  warmUpMinutes: 10,
  /** Weighted sets per muscle: 10 to 20 a week is the common range for growth. */
  maxWeeklySets: 20,
  /** Weighted sets on a day that make it a hard day for that muscle. */
  hardDaySets: 3,
  /** Weighted sets on a day that count as working a muscle group that day. */
  workedDaySets: 1,
  /** No muscle is worked hard on two days in a row. */
  minDaysBetweenHardDays: 2,
  /** Of the sets of the build week before it. */
  lighterSetsShare: 0.6,
  taperSetsShare: 0.7,
  /** With 2 or more sets of a bodyweight exercise, each set's share of the person's most reps. */
  multiSetRepShare: 0.85,
  /** Reps a set on an assisted machine. Past it, the plan takes help away instead of adding reps. */
  maxAssistedReps: 12,
  /** Build weeks in a row that the goal lift may stay at the same top weight. */
  maxBuildWeeksAtTop: 2
}
