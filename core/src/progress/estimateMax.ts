/**
 * A one-rep max estimated from a set (Epley): weight x (1 + reps / 30); one rep is the weight itself.
 * @param amount - the weight, in any unit; the max is in the same one
 * @param reps
 */
export const estimateMax = (amount: number, reps: number): number => reps <= 1 ? amount : amount * (1 + reps / 30)
