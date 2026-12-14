const withoutName = load => {
  if (!load) return load
  const { name, ...rest } = load
  return rest
}

/**
 * A plan context without the names a person typed: an exercise they made is 'custom exercise 1' (its muscles say what
 * it is), and a machine goes by its equipment. Exercises from the shared catalog keep their names. The checks' errors
 * name exercises and machines, so the errors a model reads come from this context too. WP-35, design D6.
 * @param {PlanContext} context
 * @returns {PlanContext} a copy; the one given stays as it is
 */
export const hideNames = context => {
  let customs = 0
  const exercises = context.exercises.map(exercise => ({
    ...exercise,
    name: exercise.custom ? `custom exercise ${++customs}` : exercise.name,
    load: withoutName(exercise.load),
    ...(exercise.addedLoad ? { addedLoad: withoutName(exercise.addedLoad) } : {})
  }))
  const goalExercise = exercises.find(exercise => exercise.id === context.goal.exerciseId)
  return { ...context, exercises, goal: { ...context.goal, name: goalExercise ? goalExercise.name : null } }
}
