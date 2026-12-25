import type { ReactNode } from 'react'
import { localDate } from '../../../core/src/dates/localDate'
import type { SavedEntry } from '../../../core/src/logging/types'
import type { ExerciseId } from '../../../core/src/records/types'
import Example from '../components/Example'
import { readPreferredUnit } from '../data/units/readPreferredUnit'
import { t } from '../text/t'
import TodayEntries from './TodayEntries'

const EXERCISE: ExerciseId = '00000000-0000-4000-8000-000000000000'
const AMOUNTS = { kg: 40, lbs: 90 }

/** What Today looks like after a workout, for people who haven't logged one yet. */
export default function ExampleEntries(): ReactNode {
  const unit = readPreferredUnit()
  const entry = (id: SavedEntry['_id'], order: number, reps: number): SavedEntry => ({
    _id: id, order, exercise_id: EXERCISE, date: localDate(), type: 'strength', sets: 2, reps, weight: { amount: AMOUNTS[unit], unit }, saved_at: new Date().toISOString()
  })
  return <Example caption={t('example.entries')}>
    <TodayEntries
      entries={[entry('00000000-0000-4000-8000-000000000001', 1, 10), entry('00000000-0000-4000-8000-000000000002', 2, 8)]}
      exercises={[{ _id: EXERCISE, name: t('example.exercise') }]}
      onRemove={() => undefined}
    />
  </Example>
}
