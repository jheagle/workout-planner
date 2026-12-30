import { canMake } from '../../gym/canMake.ts'
import { roundToEquipment } from '../../gym/roundToEquipment.ts'
import type { Load } from '../../gym/types.ts'
import type { PlacedExercise, PlanError, PlanRule } from './types.ts'
import { weightLoad } from './weightLoad.ts'
import { weightText } from './weightText.ts'

/** What an entry's weight has to be on, or null for one done at bodyweight. */
const equipmentOf = ({ item, exercise }: PlacedExercise): string | null => {
  const isAdded = item.weight !== null || Boolean(item.equipmentId)
  return exercise.loadedEquipment ?? (isAdded ? exercise.addedEquipment ?? null : null)
}

const bodyweightErrors = ({ path, item, exercise }: PlacedExercise): PlanError[] => [
  ...(item.equipmentId === null ? [] : [{ path: `${path}.equipmentId`, message: `${exercise.name} has no loaded equipment; use null` }]),
  ...(item.weight === null ? [] : [{ path: `${path}.weight`, message: `${exercise.name} takes no weight; use null` }])
]

const rangeText = ({ unit, min, step, max }: Load): string =>
  `${unit}, from ${String(min)} in steps of ${String(step)}${max === undefined ? '' : ` up to ${String(max)}`}`

const loadedErrors = ({ path, item, exercise }: PlacedExercise, equipmentId: string, load: Load): PlanError[] => {
  const label = load.name ?? equipmentId
  const errors: PlanError[] = item.equipmentId === equipmentId ? [] : [{ path: `${path}.equipmentId`, message: `should be ${equipmentId}` }]
  if (!item.weight) {
    errors.push({ path: `${path}.weight`, message: `${exercise.name} needs a weight on the ${label}` })
  } else if (!canMake(item.weight, load)) {
    errors.push({
      path: `${path}.weight`,
      message: `the ${label} can't make ${weightText(item.weight)} (${rangeText(load)}); nearest is ${weightText(roundToEquipment(item.weight, load))}`
    })
  }
  return errors
}

/**
 * A loaded exercise names its equipment and has a weight that equipment can make (the error says the nearest). A bodyweight
 * exercise has neither. One that can take added weight (dips on a belt) is either.
 */
export const weightsFitEquipment: PlanRule = ({ items }) => items.flatMap(entry => {
  const equipmentId = equipmentOf(entry)
  const load = weightLoad(entry.exercise)
  return equipmentId && load ? loadedErrors(entry, equipmentId, load) : bodyweightErrors(entry)
})
