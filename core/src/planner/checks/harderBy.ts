import { isAssisted } from '../../gym/isAssisted.ts'
import type { Load } from '../../gym/types.ts'

/**
 * How much harder one weight is than another: above 0 when it's harder. On an assisted machine that's the one with less
 * counterweight.
 */
export const harderBy = (load: Load, weight: number, than: number): number => isAssisted(load) ? than - weight : weight - than
