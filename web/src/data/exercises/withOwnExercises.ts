import type { Exercise } from '../../../../core/src/records/types'
import type { StoreView } from '../store/types'

/**
 * The exercises everyone has, and the ones the user added on this device. One that has since joined the shared list
 * under the same _id is there once.
 */
export const withOwnExercises = (shared: readonly Exercise[], store: StoreView): Exercise[] => {
  const ids = new Set(shared.map(({ _id }) => _id))
  return [...shared, ...(store.read('exercises') as Exercise[]).filter(({ _id }) => !ids.has(_id))]
}
