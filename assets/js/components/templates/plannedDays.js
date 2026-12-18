/* global treeloomComponents */
import { workoutWeight } from '#core/units/workoutWeight.ts'
import { showWeight } from '#core/units/showWeight.ts'
import { parseDate } from '#core/dates/parseDate.ts'

const { element, heading, listItem, paragraph, text, unorderedList } = treeloomComponents

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

/**
 * A planned day's heading: "Monday 2026-12-14, week 2 (lighter)".
 * @param {{date: string, week: number, kind: string}} day
 * @returns {string}
 */
export const formatPlannedDay = ({ date, week, kind }) => {
  const parsed = parseDate(date)
  const weekday = parsed ? `${WEEKDAYS[parsed.getDay()]} ` : ''
  return `${weekday}${date}, week ${week} (${kind})`
}

/**
 * One planned exercise in a line, its weight in the viewer's unit and, when the equipment's unit differs, as planned
 * in brackets: "Bench Press: 3x5 at 65.8 kg (145 lbs)". With no weight: "Pull-ups: 2x8".
 * @param {Object} exercise - a planned_workouts row with its exercise's name
 * @param {string} [preferredUnit='kg'] - 'kg' or 'lbs'
 * @returns {string}
 */
export const formatPlannedExercise = (exercise, preferredUnit = 'kg') => {
  const shown = showWeight(workoutWeight(exercise), preferredUnit)
  const load = shown ? ` at ${shown.entered ? `${shown.text} (${shown.entered})` : shown.text}` : ''
  return `${exercise.name}: ${exercise.sets}x${exercise.reps}${load}`
}

/**
 * The next planned days of the saved plan, each a heading and its exercises in order.
 * @param {Array<{date: string, week: number, kind: string, exercises: Array<Object>}>} days - getPlannedDays()'s shape
 * @param {string} [preferredUnit='kg'] - 'kg' or 'lbs'
 * @returns {DomItem}
 */
export const plannedDays = (days = [], preferredUnit = 'kg') => element('section', [
  heading(2, [text('Next planned workouts')]),
  ...(days.length
    ? days.map(day => element('article', [
      heading(3, [text(formatPlannedDay(day))]),
      unorderedList(day.exercises.map(exercise => listItem([text(formatPlannedExercise(exercise, preferredUnit))])))
    ]))
    : [paragraph('No saved plan yet. Make one with npm run plan -- --save.')])
], 'planned-days', { 'aria-label': 'Next planned workouts' })
