/** What a tip is about; it picks the picture. */
export type TipKind = 'app' | 'training' | 'health' | 'kind'

/**
 * A short tip or a kind word for each day, in the order they come. Their words are in the catalog, by id. The kinds
 * take turns, so two days in a row differ.
 */
export const TIPS = [
  { id: 'ready', kind: 'kind' },
  { id: 'sameNumbers', kind: 'app' },
  { id: 'lighterFirst', kind: 'training' },
  { id: 'sleep', kind: 'health' },
  { id: 'readyMuscles', kind: 'app' },
  { id: 'startAgain', kind: 'kind' },
  { id: 'smallSteps', kind: 'training' },
  { id: 'friend', kind: 'health' },
  { id: 'backup', kind: 'app' },
  { id: 'restBetween', kind: 'training' },
  { id: 'restDay', kind: 'kind' },
  { id: 'water', kind: 'health' },
  { id: 'slowDown', kind: 'training' },
  { id: 'ownExercise', kind: 'app' },
  { id: 'walk', kind: 'health' },
  { id: 'shortOnTime', kind: 'training' },
  { id: 'hardDay', kind: 'kind' },
  { id: 'units', kind: 'app' },
  { id: 'pain', kind: 'training' },
  { id: 'talk', kind: 'health' }
] as const satisfies readonly { id: string, kind: TipKind }[]

export type Tip = typeof TIPS[number]
