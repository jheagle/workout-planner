import type { ReactNode } from 'react'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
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
import Icon from '../components/Icon'
import AddExercise from './AddExercise'
import type { ExerciseGroup } from './ExercisePicker'
import ExercisePicker from './ExercisePicker'
import NumberField from './NumberField'
import RepsLeft from './RepsLeft'
import { t } from '../text/t'
import UnitToggle from '../components/UnitToggle'

/** The usual smallest step up on the equipment. */
const WEIGHT_STEP: Record<WeightUnit, number> = { kg: 2.5, lbs: 5 }
const SECONDS_STEP = 5

type LogFormProps = {
  /**
   * Log a set of this planned exercise, or of another in its place: the list has the similar ones first. The next set
   * is what it opens with; its exercise is another one when that was done in its place before. Without it, the list has
   * every exercise and nothing is picked. isAgain is for one from a past workout, not from the plan.
   */
  only?: { exercise: LoggingExercise, line: LoggedLine, next: { exercise: LoggingExercise, line: LoggedLine }, isAgain?: boolean },
  exercises: LoggingExercise[],
  /** What the exercise list can be filtered by. */
  filters: ExerciseFilters,
  /** Every entry on this phone, for the last session and today's lines. */
  entries: SavedEntry[],
  /** Stores the line. When it fails, the form keeps its numbers. */
  onSave: (exercise: LoggingExercise, line: LoggedLine) => Promise<void>,
  /** Stores a new exercise of the user's own. Without it, the list has no button to add one. */
  onAddExercise?: (name: string) => Promise<LoggingExercise>,
  /** Called with the exercise whose numbers were changed but not saved, and with nothing once there is none. */
  onUnsaved?: (exercise: LoggingExercise | undefined) => void,
  /** Nothing was ever logged: say hello to someone new. */
  isFirst?: boolean
}

/**
 * Log one line of an exercise. It starts from last time's numbers, so a repeat is one tap on Save. After that it closes
 * to a message with a button for another set.
 */
export default function LogForm({ only, exercises, filters, entries, onSave, onAddExercise, onUnsaved, isFirst = false }: LogFormProps): ReactNode {
  const today = localDate()
  const todayLines = (of: LoggingExercise): LoggedLine[] => entries.filter(entry => entry.exercise_id === of._id && entry.date === today)
  /** What the form starts from: the planned line, else what was done last. One never done has the plan's reps. */
  const lineFor = (chosen: LoggingExercise): LoggedLine | undefined => {
    if (chosen._id === only?.next.exercise._id) return only.next.line
    if (chosen._id === only?.exercise._id) return only.line
    return startingLine(latestSession(chosen, entries, today), todayLines(chosen)) ?? (only && { ...only.line, weight: null })
  }
  /** While following a plan it's one set at a time. */
  const fieldsFor = (chosen: LoggingExercise): LineFields => ({ ...lineFields(lineFor(chosen), readPreferredUnit()), ...(only ? { sets: '1' } : {}) })
  const [exercise, setExercise] = useState(only?.next.exercise)
  /** The numbers the form opened with. */
  const [start, setStart] = useState<LineFields>(() => only ? fieldsFor(only.next.exercise) : lineFields(undefined, readPreferredUnit()))
  const [fields, setFields] = useState(start)
  /** What was saved last, to add another set of it. */
  const [last, setLast] = useState<{ exercise: LoggingExercise, fields: LineFields }>()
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

  const unsaved = exercise && JSON.stringify(fields) !== JSON.stringify(start) ? exercise : undefined
  const tellUnsaved = useEffectEvent((changed: LoggingExercise | undefined) => { onUnsaved?.(changed) })
  useEffect(() => { tellUnsaved(unsaved) }, [unsaved])

  const lastSession = exercise && latestSession(exercise, entries, today)
  const update = (change: Partial<LineFields>): void => { setFields(current => ({ ...current, ...change })) }

  const choose = (chosen: LoggingExercise, numbersFrom = fieldsFor(chosen)): void => {
    setExercise(chosen)
    setLast(undefined)
    setSaved('')
    setProblem('')
    setStart(numbersFrom)
    setFields(numbersFrom)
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
      setLast({ exercise, fields: { ...fields, sets: '1', rir: undefined } })
      setExercise(undefined)
      // The button is gone: to the message
      goTo.current = 'form'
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
    {/* Always there, or a screen reader wouldn't hear the message come in */}
    <div className={last ? 'grid gap-3 rounded-xl bg-tint p-4' : saved ? '' : '-mb-4'}>
      <p role="status" className={last ? 'flex items-start gap-2 font-semibold' : ''}>{last && <Icon name="done" />}{saved}</p>
      {last && <button type="button" className="button-main" onClick={() => { choose(last.exercise, last.fields) }}>{t('log.another')}</button>}
    </div>
    {!only && <div className="grid gap-1">
      <h3 className="font-semibold">{t(isFirst ? 'first.log' : 'log.new')}</h3>
      {!exercise && <p className={isFirst ? '' : 'text-muted'}>{t(isFirst ? 'first.today' : 'log.newHint')}</p>}
    </div>}
    <div data-tour={only ? undefined : 'log'}>
      <ExercisePicker
        groups={groups}
        filters={filters}
        chosen={exercise}
        nameOf={({ _id, name }) => _id === only?.exercise._id ? t(only.isAgain ? 'again.exercise' : 'log.planned', { name }) : name}
        onChoose={chosen => { choose(chosen) }}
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
        <UnitToggle legend={t('log.unit')} isLegendHidden unit={fields.unit} onChange={unit => { update({ unit }) }} />
      </NumberField>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(9rem,100%),1fr))] gap-4">
        <NumberField label={t('log.sets')} value={fields.sets} step={1} min={1} onChange={sets => { update({ sets }) }} />
        <NumberField label={t(fields.timed ? 'log.seconds' : 'log.reps')} value={fields.count} step={fields.timed ? SECONDS_STEP : 1} min={1} onChange={count => { update({ count }) }} />
      </div>
      {!fields.timed && <RepsLeft value={fields.rir} onChange={rir => { update({ rir }) }} />}
      <label className="flex min-h-11 items-center gap-1 justify-self-start">
        <input type="checkbox" checked={fields.timed} onChange={event => { update({ timed: event.target.checked, count: '' }) }} />
        {t('log.timed')}
      </label>
      <button type="submit" className="button-main min-h-14 text-lg" aria-disabled={saving}>{t('log.save')}</button>
    </div>}
    <p role="alert" className="font-semibold empty:-mt-4">{problem}</p>
  </form>
}
