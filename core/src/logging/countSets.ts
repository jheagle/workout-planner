import type { LoggedLine } from './types.ts'

/** How many sets the lines have together. A line that doesn't say is one. */
export const countSets = (lines: readonly LoggedLine[]): number => lines.reduce((sum, { sets = 1 }) => sum + sets, 0)
