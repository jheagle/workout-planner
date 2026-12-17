/**
 * @jest-environment node
 */
import { setUp } from 'test-filesystem'
import { query, quote } from './index.js'
import { applyMuscleMap, equipment, exerciseEquipment, exerciseShares, muscles } from './muscleMap.js'
import { createTestDatabase } from './testDatabase.js'

const databasePath = 'muscle-map-test-database/'
setUp.setDefaults(databasePath)

describe('the muscle map data', () => {
  const keys = new Set(muscles.map(muscle => muscle.key))

  test('every key is unique', () => {
    expect(keys.size).toBe(muscles.length)
  })

  test('every region names a muscle that exists, comes before it and has no parent itself', () => {
    muscles.filter(muscle => muscle.parent).forEach(region => {
      const parent = muscles.find(muscle => muscle.key === region.parent)
      expect(parent).toBeDefined()
      expect(parent.parent).toBeUndefined()
      expect(muscles.indexOf(parent)).toBeLessThan(muscles.indexOf(region))
    })
  })

  test.each(Object.entries(exerciseShares))('%s links only to known muscles, never to a muscle split into regions, with shares of 0-100 and one at 100', (name, shares) => {
    const parents = new Set(muscles.filter(muscle => muscle.parent).map(muscle => muscle.parent))
    Object.entries(shares).forEach(([key, share]) => {
      expect(keys.has(key)).toBe(true)
      expect(parents.has(key)).toBe(false)
      expect(share).toBeGreaterThan(0)
      expect(share).toBeLessThanOrEqual(100)
    })
    expect(Object.values(shares)).toContain(100)
  })

  test('every exercise with equipment has shares, and names equipment that exists or is added', () => {
    const known = new Set(['barbell', 'bench', 'dumbbells', 'machine', 'cable_machine', 'suspension_trainer_trx', 'smith_machine',
      'dip_bars', 'pull_up_bar', 'ez_bar', 'decline_bench', ...equipment.map(item => item.key)])
    Object.entries(exerciseEquipment).forEach(([name, needed]) => {
      expect(exerciseShares[name]).toBeDefined()
      needed.forEach(id => expect(known.has(id)).toBe(true))
    })
  })
})

describe('applyMuscleMap', () => {
  beforeEach(() => setUp.beforeEach().then(() => createTestDatabase(databasePath)))
  afterEach(setUp.afterEach)

  test('adds the regions, replaces a mapped exercise\'s links, reports the rest, and changes nothing the second time', async () => {
    const report = await applyMuscleMap(query, quote)
    expect(report.musclesAdded).toHaveLength(muscles.length - 14)
    expect(report.musclesUpdated).toContain('Gluteus Maximus -> Glutes')
    // Of the seed's exercises only Deadlift has its sheet name; the other two are renamed by the sheet import
    expect(report.exercisesLinked).toBe(1)
    expect(report.unmapped).toEqual(['Bench Press', 'Squat'])
    expect(report.missing).toHaveLength(Object.keys(exerciseShares).length - 1)

    const [[deadlift]] = await query("read exercises where name = 'Deadlift'")
    const [links] = await query(`read exercise_muscle where exercise_id = ${quote(String(deadlift._id))}`)
    const [storedMuscles] = await query('read muscles')
    const keyOf = new Map(storedMuscles.map(muscle => [muscle._id, muscle.key]))
    expect(Object.fromEntries(links.map(link => [keyOf.get(link.muscle_id), link.muscle_rank]))).toEqual(exerciseShares.Deadlift)
    const [[upperChest]] = await query("read muscles where key = 'chest_upper'")
    expect(keyOf.get(upperChest.parent_id)).toBe('chest')

    expect(report.equipmentAdded).toEqual(equipment.map(item => item.name))
    await query("insert exercises values name = 'Box Jumps', description = ''")
    const withBox = await applyMuscleMap(query, quote)
    expect(withBox.equipmentAdded).toEqual([])
    expect(withBox.equipmentLinks).toBe(1)
    const [[box]] = await query("read exercises where name = 'Box Jumps'")
    const [boxGear] = await query(`read exercise_equipment where exercise_id = ${quote(String(box._id))}`)
    const [[plyoBox]] = await query("read equipment where key = 'plyo_box'")
    expect(boxGear.map(link => link.equipment_id)).toEqual([plyoBox._id])

    const again = await applyMuscleMap(query, quote)
    expect(again.equipmentLinks).toBe(0)
    expect(again.musclesAdded).toEqual([])
    expect(again.musclesUpdated).toEqual([])
    const [linksAgain] = await query(`read exercise_muscle where exercise_id = ${quote(String(deadlift._id))}`)
    expect(linksAgain.map(link => link._id).sort()).toEqual(links.map(link => link._id).sort())
  })
})
