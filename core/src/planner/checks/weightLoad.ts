import type { Load } from '../../gym/types.ts'
import type { ContextExercise } from '../types.ts'

/** What an exercise's weights are on: its load, or the weight added to a bodyweight exercise (a dip belt). */
export const weightLoad = ({ load, addedLoad }: ContextExercise): Load | null => load ?? addedLoad ?? null
