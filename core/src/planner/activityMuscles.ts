/**
 * The muscle groups (muscle keys) each kind of other training uses. None is worked hard on its day or the day before, so a
 * run starts on recovered legs.
 */
export const ACTIVITY_MUSCLE_GROUPS: Record<string, string[]> = {
  run: ['calves', 'glutes', 'hamstrings', 'quads'],
  bike: ['glutes', 'hamstrings', 'quads']
}
