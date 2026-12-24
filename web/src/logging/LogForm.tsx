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
import AddExercise from './AddExercise'
import NumberField from './NumberField'

/** The usual smallest step up on the equipment. */
const WEIGHT_STEP: Record<WeightUnit, number> = { kg: 2.5, lbs: 5 }
const SECONDS_STEP = 5

type LogFormProps = {
  /** Log only this exercise, starting from this line. Without it, there's a list to pick from. */
  only?: { exercise: LoggingExercise, line: LoggedLine },
  exercises: LoggingExercise[],
  /** Every entry on this phone, for the last session and today's lines. */
  entries: SavedEntry[],
  /** Stores the line. When it fails, the form keeps its numbers. */
  onSave: (exercise: LoggingExercise, line: LoggedLine) => Promise<void>,
  /** Stores a new exercise of the user's own. Without it, the list has no button to add one. */
  onAddExercise?: (name: string) => Promise<LoggingExercise>
}

/** Log one line of an exercise. It starts from last time's numbers, so a repeat is one tap on Save. */
export default function LogForm({ only, exercises, entries, onSave, onAddExercise }: LogFormProps): ReactNode {
  const id = useId()
  const [exercise, setExercise] = useState(only?.exercise)
  const [fields, setFields] = useState<LineFields>(() => lineFields(only?.line, readPreferredUnit()))
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState('')
  const [problem, setProblem] = useState('')

  const [isAdding, setIsAdding] = useState(false)

  const form = useRef<HTMLFormElement>(null)
  const picker = useRef<HTMLSelectElement>(null)
  const wasAdding = useRef(false)
  const today = localDate()

  // Opened by a button: Tab goes on from here. Not in a field, or the phone's keyboard would cover the form
  const isOnly = only !== undefined
  useEffect(() => {
    if (!isOnly) return
    form.current?.focus({ preventScroll: true })
    form.current?.scrollIntoView({ block: 'nearest' })
  }, [isOnly])

  // Back from adding an exercise
  useEffect(() => {
    if (wasAdding.current && !isAdding) picker.current?.focus()
    wasAdding.current = isAdding
  }, [isAdding])

  const lastSession = exercise && latestSession(exercise, entries, today)
  const todayLines = (of: LoggingExercise): LoggedLine[] => entries.filter(entry => entry.exercise_id === of._id && entry.date === today)
  const update = (change: Partial<LineFields>): void => { setFields(current => ({ ...current, ...change })) }

  const choose = (chosen: LoggingExercise | undefined): void => {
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

  if (isAdding && onAddExercise) {
    return <AddExercise
      exercises={exercises}
      onAdd={onAddExercise}
      onChosen={(chosen, isNew) => {
        choose(chosen)
        setSaved(isNew ? `Added ${chosen.name}.` : `${chosen.name} was in the list already.`)
        setIsAdding(false)
      }}
      onCancel={() => { setIsAdding(false) }}
    />
  }

  return <form ref={form} tabIndex={-1} aria-label={only && `Log ${only.exercise.name}`} className="grid gap-4 outline-none" onSubmit={event => { event.preventDefault(); void save() }}>
    {!only && <div data-tour="log">
      <label htmlFor={`${id}-exercise`}>Exercise</label>
      <select ref={picker} id={`${id}-exercise`} className="w-full" value={exercise?._id ?? ''} onChange={event => { choose(exercises.find(({ _id }) => _id === event.target.value)) }}>
        <option value="" disabled>Choose an exercise</option>
        {exercises.map(({ _id, name }) => <option key={_id} value={_id}>{name}</option>)}
      </select>
      {onAddExercise && <button type="button" className="mt-2 w-full" onClick={() => { setIsAdding(true) }}>Add your own exercise</button>}
    </div>}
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
