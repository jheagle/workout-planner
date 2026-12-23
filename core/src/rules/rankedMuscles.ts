import type { Muscle } from '../records/types.ts'

/** A muscle that is counted on its own, with its full name and the name of the muscle it is part of. */
export type RankedMuscle = { muscle: Muscle, name: string, group: string }

/**
 * The muscles that sets are counted for. One split into regions (Pectorals: upper chest, mid and lower chest) is
 * counted by its regions, since exercises link to those, so it isn't listed itself.
 * @param muscles - every muscle
 */
export const rankedMuscles = (muscles: Muscle[]): RankedMuscle[] => {
  const parentIds = new Set(muscles.map(({ parent_id }) => parent_id).filter(Boolean))
  const byId = new Map(muscles.map(muscle => [muscle._id, muscle]))
  return muscles.filter(({ _id }) => !parentIds.has(_id)).map(muscle => {
    const parent = muscle.parent_id ? byId.get(muscle.parent_id) : undefined
    return { muscle, name: parent ? `${parent.name}: ${muscle.name}` : muscle.name, group: parent ? parent.name : muscle.name }
  })
}
