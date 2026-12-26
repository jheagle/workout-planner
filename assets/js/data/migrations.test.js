/**
 * @jest-environment node
 */
import { setUp } from 'test-filesystem'
import { configure, query, quote } from './index.js'
import { migrate } from './migrations.js'

const databasePath = 'migrations-test-database/'
setUp.setDefaults(databasePath)

beforeEach(() => setUp.beforeEach().then(() => configure({ databasePath })))
afterEach(setUp.afterEach)

describe('migrate', () => {
  test('moves weight_effort into weight and unit, or seconds, keeps free text in the note, and runs only once', async () => {
    await query('create exercises (_id string auto, name string, description string optional, primary key (_id))')
    // The workouts record as it was before the change
    await query(`create workouts (_id string auto, exercise_id string, weight_effort string optional, reps int optional,
      sets int optional, note string optional, order int, date string, primary key (_id))`)
    await query(`insert workouts values
      (exercise_id = '1', weight_effort = '67.5lbs', sets = 1, reps = 10, order = 0, date = '2026-11-01'),
      (exercise_id = '1', weight_effort = '2x40lbs', sets = 3, reps = 10, order = 1, date = '2026-11-01'),
      (exercise_id = '2', weight_effort = '0:30', sets = 5, order = 2, date = '2026-11-01'),
      (exercise_id = '3', weight_effort = ${quote("bar + 2 25's")}, sets = 3, reps = 8, note = 'easy', order = 3, date = '2026-11-01'),
      (exercise_id = '4', sets = 3, reps = 12, order = 4, date = '2026-11-01')`)

    const ran = await migrate(query, quote)
    expect(ran.map(each => each.name)).toEqual(['2026-11-26 weight and unit', '2026-12-06 body weights', '2026-12-08 plans', '2026-12-08 workout source', '2026-12-14 custom exercises', '2026-12-18 workout saved at', '2026-12-21 workout type', '2026-12-22 activities', '2026-12-26 workout reps in reserve'])
    expect(ran[0].result).toEqual({ converted: 4, unread: ["bar + 2 25's"] })

    const [rows] = await query('read workouts sort order')
    expect(rows.map(row => [row.weight, row.unit, row.seconds, row.note, row.weight_effort])).toEqual([
      ['67.5', 'lbs', undefined, undefined, undefined],
      ['80', 'lbs', undefined, undefined, undefined],
      [undefined, undefined, 30, undefined, undefined],
      [undefined, undefined, undefined, "easy (bar + 2 25's)", undefined],
      [undefined, undefined, undefined, undefined, undefined]
    ])
    const [{ definition }] = await query('describe workouts')
    expect(definition.map(field => field.name)).not.toContain('weight_effort')

    expect(await migrate(query, quote)).toEqual([])
  })

  test('adds body_weights (WP-9): dated entries stored as entered', async () => {
    await query('create exercises (_id string auto, name string, description string optional, primary key (_id))')
    await query('create workouts (_id string auto, exercise_id string, weight string optional, unit string optional, ' +
      'seconds int optional, reps int optional, sets int optional, note string optional, order int, date string, primary key (_id))')

    expect((await migrate(query, quote)).map(each => each.name)).toEqual(['2026-12-06 body weights', '2026-12-08 plans', '2026-12-08 workout source', '2026-12-14 custom exercises', '2026-12-18 workout saved at', '2026-12-21 workout type', '2026-12-22 activities', '2026-12-26 workout reps in reserve'])
    await query("insert body_weights values (date = '2026-11-23', weight = '74.3', unit = 'kg', source = 'garmin')")
    const [rows] = await query('read body_weights')
    expect(rows.map(({ date, weight, unit, source }) => ({ date, weight, unit, source })))
      .toEqual([{ date: '2026-11-23', weight: '74.3', unit: 'kg', source: 'garmin' }])

    expect(await migrate(query, quote)).toEqual([])
  })

  test('gives every row a UUID id (WP-60): reference data keeps its readable name as key, and every link follows', async () => {
    const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
    const benchId = '9b2f8f0e-1c4b-4a43-9a51-2a9e6f0c7d11'
    // The records as they were before WP-60: number ids from the first data, readable ones from later, UUIDs since
    await query(`create exercises (_id string auto, name string, description string optional, custom boolean optional, primary key (_id));
      create muscles (_id string, name string, alias string optional, image string optional, parent_id string optional, primary key (_id));
      create equipment (_id string, name string, primary key (_id));
      create categories (_id string, name string, kind string, primary key (_id));
      create workouts (_id string auto, exercise_id string, reps int optional, sets int optional, note string optional, order int,
        date string, weight string optional, unit string optional, seconds int optional, source string optional, primary key (_id),
        index (date), foreign key (exercise_id) references exercises (_id));
      create exercise_muscle (_id string auto, exercise_id string, muscle_id string, muscle_rank int, primary key (_id),
        foreign key (exercise_id) references exercises (_id), foreign key (muscle_id) references muscles (_id));
      create exercise_equipment (_id string auto, exercise_id string, equipment_id string, primary key (_id),
        foreign key (exercise_id) references exercises (_id), foreign key (equipment_id) references equipment (_id));
      create exercise_category (_id string auto, exercise_id string, category_id string, primary key (_id),
        foreign key (exercise_id) references exercises (_id), foreign key (category_id) references categories (_id));
      create body_weights (_id string auto, date string, weight string, unit string, source string optional, primary key (_id));
      create plans (_id string auto, created string, status string, start_date string, weeks int, goal_exercise_id string,
        goal_weight string, goal_unit string, goal_reps int, summary string, model string optional, primary key (_id));
      create planned_workouts (_id string auto, plan_id string, date string, week int, kind string, exercise_id string,
        equipment_id string optional, sets int, reps int, weight string optional, unit string optional, order int, primary key (_id),
        index (date))`)
    await query(`insert exercises values (_id = '1', name = 'Barbell bench press'), (_id = ${quote(benchId)}, name = 'Dips');
      insert muscles values (_id = '11', name = 'Pectorals'), (_id = 'chest_upper', name = 'Upper chest', parent_id = '11'),
        (_id = '14', name = 'Triceps');
      insert equipment values (_id = 'barbell', name = 'barbell'), (_id = 'dip_bars', name = 'dip bars');
      insert categories values _id = 'upper', name = 'Upper', kind = 'area';
      insert workouts values (_id = '1', exercise_id = '1', sets = 3, reps = 10, order = 0, date = '2024-06-02'),
        (exercise_id = ${quote(benchId)}, sets = 2, reps = 12, order = 1, date = '2024-06-02');
      insert exercise_muscle values (exercise_id = '1', muscle_id = 'chest_upper', muscle_rank = 70),
        (exercise_id = '1', muscle_id = '14', muscle_rank = 50), (exercise_id = ${quote(benchId)}, muscle_id = '14', muscle_rank = 100);
      insert exercise_equipment values (exercise_id = '1', equipment_id = 'barbell'), (exercise_id = ${quote(benchId)}, equipment_id = 'dip_bars');
      insert exercise_category values exercise_id = '1', category_id = 'upper';
      insert plans values created = '2026-12-08', status = 'active', start_date = '2026-12-14', weeks = 1, goal_exercise_id = '1',
        goal_weight = '205', goal_unit = 'lbs', goal_reps = 1, summary = 'One week.';
      insert planned_workouts values plan_id = 'p', date = '2026-12-14', week = 1, kind = 'build', exercise_id = '1',
        equipment_id = 'barbell', sets = 3, reps = 5, weight = '185', unit = 'lbs', order = 0`)

    const ran = await migrate(query, quote)
    expect(ran).toEqual([{
      name: '2026-12-17 uuid primary keys',
      result: { exercises: 1, muscles: 3, equipment: 2, categories: 1, workouts: 1 }
    }, {
      name: '2026-12-18 workout saved at',
      result: { added: 'workouts.saved_at' }
    }, {
      name: '2026-12-21 workout type',
      result: { added: 'workouts.type' }
    }, {
      name: '2026-12-22 activities',
      result: { created: 'activities' }
    }, {
      name: '2026-12-26 workout reps in reserve',
      result: { added: 'workouts.rir' }
    }])

    const read = async record => (await query(`read ${record}`))[0]
    const [exercises, muscles, equipment, categories, workouts, exerciseMuscle, exerciseEquipment, exerciseCategory, plans, plannedWorkouts] =
      await Promise.all(['exercises', 'muscles', 'equipment', 'categories', 'workouts', 'exercise_muscle', 'exercise_equipment',
        'exercise_category', 'plans', 'planned_workouts'].map(read))
    for (const rows of [exercises, muscles, equipment, categories, workouts, exerciseMuscle, exerciseEquipment, exerciseCategory]) {
      rows.forEach(row => { expect(row._id).toMatch(UUID) })
    }
    const byName = rows => Object.fromEntries(rows.map(row => [row.name, row]))
    const exercise = byName(exercises)
    const muscle = Object.fromEntries(muscles.map(row => [row.key, row]))
    const equipmentByKey = Object.fromEntries(equipment.map(row => [row.key, row]))
    // A UUID id stays as it was; the starting muscles get short keys, later rows keep their readable id as key
    expect(exercise.Dips._id).toBe(benchId)
    expect(muscles.map(row => [row.key, row.name])).toEqual([['chest', 'Pectorals'], ['chest_upper', 'Upper chest'], ['triceps', 'Triceps']])
    expect(muscle.chest_upper.parent_id).toBe(muscle.chest._id)
    expect(equipment.map(row => row.key)).toEqual(['barbell', 'dip_bars'])
    expect(categories.map(row => [row.key, row.name, row.kind])).toEqual([['upper', 'Upper', 'area']])

    // Every link points at the new ids
    const bench = exercise['Barbell bench press']._id
    expect(workouts.map(row => [row.exercise_id, row.sets]).sort()).toEqual([[bench, 3], [benchId, 2]].sort())
    expect(exerciseMuscle.map(row => [row.exercise_id, row.muscle_id, row.muscle_rank]).sort()).toEqual([
      [bench, muscle.chest_upper._id, 70], [bench, muscle.triceps._id, 50], [benchId, muscle.triceps._id, 100]
    ].sort())
    expect(exerciseEquipment.map(row => [row.exercise_id, row.equipment_id]).sort()).toEqual([
      [bench, equipmentByKey.barbell._id], [benchId, equipmentByKey.dip_bars._id]
    ].sort())
    expect(exerciseCategory.map(row => [row.exercise_id, row.category_id])).toEqual([[bench, categories[0]._id]])
    expect(plans[0].goal_exercise_id).toBe(bench)
    expect(plannedWorkouts.map(row => [row.exercise_id, row.equipment_id])).toEqual([[bench, equipmentByKey.barbell._id]])

    // Keys are unique, and the migration runs once
    await expect(query("insert equipment values key = 'barbell', name = 'another barbell'")).rejects.toThrow()
    expect(await migrate(query, quote)).toEqual([])
  })
})
