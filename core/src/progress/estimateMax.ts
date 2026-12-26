/**
 * A one-rep max estimated from a set (Epley): weight x (1 + reps / 30); one rep is the weight itself.
 * @param amount - the weight, in any unit; the max is in the same one
 * @param reps
 * @param rir - Reps in reserve: how many more were possible. They count as done, since the max comes from a set to
 *   failure. When it isn't known, the set counts as one.
 */
export const estimateMax = (amount: number, reps: number, rir = 0): number => reps + rir <= 1 ? amount : amount * (1 + (reps + rir) / 30)
