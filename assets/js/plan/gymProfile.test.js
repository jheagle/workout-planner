import { existsSync } from 'node:fs'
import { isLoaded } from '#core/gym/isLoaded.ts'
import { styleText } from '#core/planner/styleText.ts'
import { joshuaProfile } from './gymProfile.js'

describe('joshuaProfile', () => {
  test('every machine is a real exercise, counted as equipment the gym has, with its weights', () => {
    Object.entries(joshuaProfile.machines).forEach(([exerciseId, machine]) => {
      expect(existsSync(`database/exercises/${exerciseId}.json`)).toBe(true)
      expect(isLoaded(joshuaProfile.equipment[machine.equipment])).toBe(true)
      expect(machine.step).toBeGreaterThan(0)
      expect(machine.max === undefined || machine.max >= machine.min).toBe(true)
    })
  })

  test('every exercise it names is a real exercise', () => {
    const { repMaxes, prefer, avoid, mustInclude, firstExercise } = joshuaProfile
    ;[...Object.keys(repMaxes), ...prefer, ...avoid, ...mustInclude, firstExercise].forEach(exerciseId => {
      expect(existsSync(`database/exercises/${exerciseId}.json`)).toBe(true)
    })
  })

  test('training days, other training and the first exercise fit together', () => {
    const { trainingDays, otherTraining, daysPerWeek, firstExercise, mustInclude } = joshuaProfile
    expect(trainingDays).toHaveLength(daysPerWeek)
    otherTraining.forEach(({ dayOfWeek }) => expect(trainingDays).not.toContain(dayOfWeek))
    expect(mustInclude).toContain(firstExercise)
  })

  test('every loaded piece has a unit, a lightest weight and a step', () => {
    Object.values(joshuaProfile.equipment).filter(isLoaded).forEach(equipment => {
      expect(['kg', 'lbs']).toContain(equipment.unit)
      expect(typeof equipment.min).toBe('number')
      expect(equipment.step).toBeGreaterThan(0)
    })
  })

  test('its training style is in the app\'s words', () => {
    expect(styleText(joshuaProfile.style)).toContain('Full body every session.')
  })
})
