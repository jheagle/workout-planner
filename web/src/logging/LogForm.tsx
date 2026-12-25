import type { ReactNode } from 'react'
import { useEffect, useId, useRef, useState } from 'react'
import { localDate } from '../../../core/src/dates/localDate'
import { similarExercises } from '../../../core/src/exercises/similarExercises'
import { latestSession } from '../../../core/src/logging/latestSession'
import { lineFields } from '../../../core/src/logging/lineFields'
import { readLine } from '../../../core/src/logging/readLine'
import { startingLine } from '../../../core/src/logging/startingLine'
import type { LineFields, LoggedLine, LoggingExercise, SavedEntry } from '../../../core/src/logging/types'
import type { WeightUnit } from '../../../core/src/units/types'
import type { ExerciseFilters } from '../data/exercises/readExerciseFilters'
import { readPreferredUnit } from '../data/units/readPreferredUnit'
import { formatLine } from './format/formatLine'
import AddExercise from './AddExercise'
import type { ExerciseGroup } from './ExercisePicker'
import ExercisePicker from './ExercisePicker'
import NumberField from './NumberField'
import { t } from '../text/t'

/** The usual smallest step up on the equipment. */
const WEIGHT_STEP: Record<WeightUnit, number> = { kg: 2.5, lbs: 5 }
const SECONDS_STEP = 5

type LogFormProps = {
  /**
   * Log this planned exercise, starting from the planned line, or another in its place: the list has the similar ones
   * first. Without it, the list has every exercise and nothing is picked.
   */
  only?: { exercise: LoggingExercise, line: LoggedLine, instead?: LoggingExercise | undefined },
  exercises: LoggingExercise[],
  /** What the exercise list can be filtered by. */
  filters: ExerciseFilters,
  /** Every entry on this phone, for the last session and today's lines. */
  entries: SavedEntry[],
  /** Stores the line. When it fails, the form keeps its numbers. */
  onSave: (exercise: LoggingExercise, line: LoggedLine) => Promise<void>,
  /** Stores a new exercise of the user's own. Without it, the list has no button to add one. */
  onAddExercise?: (name: string) => Promise<LoggingExercise>
}

/** Log one line of an exercise. It starts from last time's numbers, so a repeat is one tap on Save. */
export default function LogForm({ only, exercises, filters, entries, onSave, onAddExercise }: LogFormProps): ReactNode {
  const id = useId()
  const today = localDate()
  const todayLines = (of: LoggingExercise): LoggedLine[] => entries.filter(entry => entry.exercise_id === of._id && entry.date === today)
  /** What the form starts from: the planned line, else what was done last. One never done has the plan's sets and reps. */
  const lineFor = (chosen: LoggingExercise): LoggedLine | undefined => chosen._id === only?.exercise._id
    ? only.line
    : startingLine(latestSession(chosen, entries, today), todayLines(chosen)) ?? (only && { ...only.line, weight: null })
  const [exercise, setExercise] = useState(only?.instead ?? only?.exercise)
  const [fields, setFields] = useState<LineFields>(() => lineFields(only?.instead ? lineFor(only.instead) : only?.line, readPreferredUnit()))
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState('')
  const [problem, setProblem] = useState('')

  /** The name typed so far for an exercise to add; undefined when not adding one. */
  const [adding, setAdding] = useState<string>()

  const form = useRef<HTMLFormElement>(null)
  const numbers = useRef<HTMLDivElement>(null)
  /** The part to go to once it's shown. */
  const goTo = useRef<'numbers' | 'form'>(undefined)

  // Opened by a button: Tab goes on from here. Not in a field, or the phone's keyboard would cover the form
  const isOnly = only !== undefined
  useEffect(() => {
    if (!isOnly) return
    form.current?.focus({ preventScroll: true })
    form.current?.scrollIntoView({ block: 'nearest' })
  }, [isOnly])

  // Picked an exercise, or back from adding one. Tab goes on from here, and the phone's keyboard goes away
  useEffect(() => {
    if (goTo.current === undefined) return
    const part = goTo.current === 'numbers' ? numbers.current : form.current
    goTo.current = undefined
    part?.focus()
  })

  const lastSession = exercise && latestSession(exercise, entries, today)
  const update = (change: Partial<LineFields>): void => { setFields(current => ({ ...current, ...change })) }

  const choose = (chosen: LoggingExercise): void => {
    setExercise(chosen)
    setSaved('')
    setProblem('')
    setFields(lineFields(lineFor(chosen), readPreferredUnit()))
    goTo.current = 'numbers'
  }

  const save = async (): Promise<void> => {
    if (!exercise || saving) return
    const read = readLine(fields)
    setSaved('')
    if ('problem' in read) {
      setProblem(t(`log.problem.${read.problem}`))
      return
    }
    setProblem('')
    setSaving(true)
    try {
      await onSave(exercise, read.line)
      setSaved(t('log.saved', { name: exercise.name, line: formatLine(read.line, readPreferredUnit()) }))
      setFields(lineFields(startingLine(lastSession, [...todayLines(exercise), read.line]), fields.unit))
    } catch {
      setProblem(t('log.saveFailed'))
    } finally {
      setSaving(false)
    }
  }

  const similar = only ? similarExercises(only.exercise, exercises) : []
  const groups: ExerciseGroup[] = only
    ? [
        { exercises: [only.exercise] },
        { label: t('log.similar'), exercises: similar },
        { label: t('log.others'), exercises: exercises.filter(each => each._id !== only.exercise._id && !similar.includes(each)) }
      ]
    : [{ exercises }]

  if (adding !== undefined && onAddExercise) {
    return <AddExercise
      typed={adding}
      exercises={exercises}
      onAdd={onAddExercise}
      onChosen={(chosen, isNew) => {
        choose(chosen)
        setSaved(t(isNew ? 'addExercise.added' : 'addExercise.existed', { name: chosen.name }))
        setAdding(undefined)
      }}
      onCancel={() => {
        setAdding(undefined)
        goTo.current = 'form'
      }}
    />
  }

  return <form ref={form} tabIndex={-1} aria-label={only && t('log.form', { name: only.exercise.name })} className={`flex flex-col gap-4 outline-none ${only ? '' : 'card'}`} onSubmit={event => { event.preventDefault(); void save() }}>
    <div data-tour={only ? undefined : 'log'}>
      <ExercisePicker
        groups={groups}
        filters={filters}
        chosen={exercise}
        nameOf={({ _id, name }) => _id === only?.exercise._id ? t('log.planned', { name }) : name}
        onChoose={choose}
        onAdd={onAddExercise && setAdding}
      />
    </div>
    {exercise && <div ref={numbers} tabIndex={-1} role="group" aria-label={exercise.name} className="grid gap-4 outline-none">
      <p className="text-sm text-muted">
        {lastSession
          ? t('log.lastTime', { date: lastSession.date, lines: lastSession.lines.map(line => formatLine(line, readPreferredUnit())).join(', ') })
          : t('log.noEarlier')}
      </p>
      <NumberField label={t('log.weight', { unit: t(`units.${fields.unit}`) })} value={fields.weight} step={WEIGHT_STEP[fields.unit]} min={0} onChange={weight => { update({ weight }) }}>
        <fieldset className="flex rounded-lg border border-edge bg-card p-0.5">
          <legend className="sr-only">{t('log.unit')}</legend>
          {(['kg', 'lbs'] as const).map(unit => <label key={unit} className="grid min-h-11 min-w-11 cursor-pointer place-items-center rounded-md px-2 text-muted has-checked:bg-tint has-checked:font-semibold has-checked:text-accent has-focus-visible:outline-2 has-focus-visible:outline-accent">
            <input type="radio" className="sr-only" name={`${id}-unit`} checked={fields.unit === unit} onChange={() => { update({ unit }) }} />
            {t(`units.${unit}`)}
          </label>)}
        </fieldset>
      </NumberField>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(9rem,100%),1fr))] gap-4">
        <NumberField label={t('log.sets')} value={fields.sets} step={1} min={1} onChange={sets => { update({ sets }) }} />
        <NumberField label={t(fields.timed ? 'log.seconds' : 'log.reps')} value={fields.count} step={fields.timed ? SECONDS_STEP : 1} min={1} onChange={count => { update({ count }) }} />
      </div>
      <label className="flex min-h-11 items-center gap-1 justify-self-start">
        <input type="checkbox" checked={fields.timed} onChange={event => { update({ timed: event.target.checked, count: '' }) }} />
        {t('log.timed')}
      </label>
      <button type="submit" className="button-main min-h-14 text-lg" aria-disabled={saving}>{t('log.save')}</button>
    </div>}
    <p role="status" className="empty:-mt-4">{saved}</p>
    <p role="alert" className="font-semibold empty:-mt-4">{problem}</p>
  </form>
}
