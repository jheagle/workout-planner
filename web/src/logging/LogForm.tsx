import type { ReactNode } from 'react'
import { useEffect, useId, useRef, useState } from 'react'
import { localDate } from '../../../core/src/dates/localDate'
import { latestSession } from '../../../core/src/logging/latestSession'
import { lineFields } from '../../../core/src/logging/lineFields'
import { readLine } from '../../../core/src/logging/readLine'
import { startingLine } from '../../../core/src/logging/startingLine'
import type { LineFields, LoggedLine, LoggingExercise, SavedEntry } from '../../../core/src/logging/types'
import type { WeightUnit } from '../../../core/src/units/types'
import { readPreferredUnit } from '../data/units/readPreferredUnit'
import { formatLine } from './format/formatLine'
import NumberField from './NumberField'

/** The usual smallest step up on the equipment. */
const WEIGHT_STEP: Record<WeightUnit, number> = { kg: 2.5, lbs: 5 }
const SECONDS_STEP = 5

/** An exercise and a line to start the form with. */
export type FormStart = { exercise: LoggingExercise, line: LoggedLine }

type LogFormProps = {
  /** Filled in when the form first shows. Give the form a new key to start it over with another. */
  start?: FormStart | undefined,
  exercises: LoggingExercise[],
  /** Every entry on this phone, for the last session and today's lines. */
  entries: SavedEntry[],
  /** Stores the line. When it fails, the form keeps its numbers. */
  onSave: (exercise: LoggingExercise, line: LoggedLine) => Promise<void>
}

/** Log one line of an exercise. It starts from last time's numbers, so a repeat is one tap on Save. */
export default function LogForm({ start, exercises, entries, onSave }: LogFormProps): ReactNode {
  const id = useId()
  const [exercise, setExercise] = useState(start?.exercise)
  const [fields, setFields] = useState<LineFields>(() => lineFields(start?.line, readPreferredUnit()))
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState('')
  const [problem, setProblem] = useState('')

  const picker = useRef<HTMLSelectElement>(null)
  const today = localDate()

  // Filled in from the plan further up: take the eyes and the keyboard here
  useEffect(() => { if (start) picker.current?.focus() }, [start])

  const lastSession = exercise && latestSession(exercise, entries, today)
  const todayLines = (of: LoggingExercise): LoggedLine[] => entries.filter(entry => entry.exercise_id === of._id && entry.date === today)
  const update = (change: Partial<LineFields>): void => { setFields(current => ({ ...current, ...change })) }

  const choose = (exerciseId: string): void => {
    const chosen = exercises.find(({ _id }) => _id === exerciseId)
    setExercise(chosen)
    setSaved('')
    setProblem('')
    if (chosen) setFields(lineFields(startingLine(latestSession(chosen, entries, today), todayLines(chosen)), readPreferredUnit()))
  }

  const save = async (): Promise<void> => {
    if (!exercise || saving) return
    const read = readLine(fields)
    setSaved('')
    if ('problem' in read) {
      setProblem(read.problem)
      return
    }
    setProblem('')
    setSaving(true)
    try {
      await onSave(exercise, read.line)
      setSaved(`Saved ${exercise.name}: ${formatLine(read.line, readPreferredUnit())}.`)
      setFields(lineFields(startingLine(lastSession, [...todayLines(exercise), read.line]), fields.unit))
    } catch {
      setProblem("Couldn't save on this phone. Your numbers are still here, so try again.")
    } finally {
      setSaving(false)
    }
  }

  return <form className="grid gap-4" onSubmit={event => { event.preventDefault(); void save() }}>
    <div data-tour="log">
      <label htmlFor={`${id}-exercise`}>Exercise</label>
      <select ref={picker} id={`${id}-exercise`} className="w-full" value={exercise?._id ?? ''} onChange={event => { choose(event.target.value) }}>
        <option value="" disabled>Choose an exercise</option>
        {exercises.map(({ _id, name }) => <option key={_id} value={_id}>{name}</option>)}
      </select>
    </div>
    {exercise && <>
      <p>
        {lastSession
          ? `Last time, ${lastSession.date}: ${lastSession.lines.map(line => formatLine(line, readPreferredUnit())).join(', ')}`
          : 'No earlier session.'}
      </p>
      <NumberField label={`Weight in ${fields.unit}, empty for bodyweight`} value={fields.weight} step={WEIGHT_STEP[fields.unit]} min={0} onChange={weight => { update({ weight }) }} />
      <fieldset className="flex gap-6">
        <legend className="sr-only">Weight unit</legend>
        {(['kg', 'lbs'] as const).map(unit => <label key={unit} className="flex min-h-11 items-center gap-2">
          <input type="radio" name={`${id}-unit`} checked={fields.unit === unit} onChange={() => { update({ unit }) }} />
          {unit}
        </label>)}
      </fieldset>
      <NumberField label="Sets" value={fields.sets} step={1} min={1} onChange={sets => { update({ sets }) }} />
      <NumberField label={fields.timed ? 'Seconds' : 'Reps'} value={fields.count} step={fields.timed ? SECONDS_STEP : 1} min={1} onChange={count => { update({ count }) }} />
      <label className="flex min-h-11 items-center gap-2">
        <input type="checkbox" checked={fields.timed} onChange={event => { update({ timed: event.target.checked, count: '' }) }} />
        Timed hold
      </label>
      <button type="submit" className="min-h-14 text-xl font-semibold" aria-disabled={saving}>Save</button>
    </>}
    <p role="status">{saved}</p>
    <p role="alert" className="font-semibold">{problem}</p>
  </form>
}
