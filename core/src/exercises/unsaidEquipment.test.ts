import { expect, test } from 'vitest'
import type { Equipment, EquipmentId } from '../records/types.ts'
import { unsaidEquipment } from './unsaidEquipment.ts'

const named = (...keys: string[]): Equipment[] => keys.map(key => ({ _id: key as EquipmentId, key, name: key }))
const said = (name: string, ...keys: string[]) => unsaidEquipment(name, named(...keys)).map(({ key }) => key)

test('equipment is given when the name does not say it', () => {
  expect(said('Shoulder Press', 'machine')).toEqual(['machine'])
  expect(said('Deadlift', 'barbell')).toEqual(['barbell'])
  expect(said('Triceps Pushdown', 'cable_machine')).toEqual(['cable_machine'])
  expect(said('Triceps Extension', 'gymnastic_rings')).toEqual(['gymnastic_rings'])
})

test('a name that says it, in its own way, gets nothing', () => {
  expect(said('Cable Shoulder Press', 'cable_machine')).toEqual([])
  expect(said('MTS Row', 'machine')).toEqual([])
  expect(said('Seated Machine Row', 'machine')).toEqual([])
  expect(said('EZ-Bar Curl', 'ez_bar')).toEqual([])
  for (const name of ['Pull-ups', 'L-sit Chin-ups', 'Dead hang', 'Mixed grip chin/pull-up']) expect(said(name, 'pull_up_bar')).toEqual([])
})

test('an ordinary bench is never given, and neither is what has no key', () => {
  expect(said('Dumbbell Rows', 'dumbbells', 'bench')).toEqual([])
  expect(said('Preacher Curl', 'bench', 'machine')).toEqual(['machine'])
  expect(unsaidEquipment('Plank', [])).toEqual([])
  expect(unsaidEquipment('Row', [{ _id: 'x' as EquipmentId, name: 'Rower' }])).toEqual([])
})
