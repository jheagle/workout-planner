import type { ReactNode } from 'react'
import { useEffect, useId, useRef, useState } from 'react'
import { LONGEST_NAME, readExerciseName } from '../../../core/src/exercises/readExerciseName'
import type { LoggingExercise } from '../../../core/src/logging/types'
import { t } from '../text/t'

type AddExerciseProps = {
  /** What was typed in the search already: the name starts as this. */
  typed: string,
  /** Every exercise in the list already. */
  exercises: LoggingExercise[],
  /** Stores a new one. When it fails, the name stays in the field. */
  onAdd: (name: string) => Promise<LoggingExercise>,
  /** The exercise to log now: the new one, or the one that already had the name. */
  onChosen: (exercise: LoggingExercise, isNew: boolean) => void,
  onCancel: () => void
}

/** Add an exercise that isn't in the list, by name. */
export default function AddExercise({ typed, exercises, onAdd, onChosen, onCancel }: AddExerciseProps): ReactNode {
  const id = useId()
  const field = useRef<HTMLInputElement>(null)
  const [text, setText] = useState(typed)
  const [adding, setAdding] = useState(false)
  const [problem, setProblem] = useState('')

  // Opened by a button, to type a name
  useEffect(() => { field.current?.focus() }, [])

  const add = async (): Promise<void> => {
    if (adding) return
    const read = readExerciseName(text, exercises)
    if ('problem' in read) {
      setProblem(t(`addExercise.problem.${read.problem}`, { longest: LONGEST_NAME }))
      field.current?.focus()
      return
    }
    if ('existing' in read) {
      onChosen(read.existing, false)
      return
    }
    setProblem('')
    setAdding(true)
    try {
      onChosen(await onAdd(read.name), true)
    } catch {
      setProblem(t('addExercise.failed'))
      setAdding(false)
    }
  }

  return <form aria-label={t('picker.add')} className="card grid gap-4" onSubmit={event => { event.preventDefault(); void add() }}>
    <div>
      <label htmlFor={id} className="field-label">{t('addExercise.name')}</label>
      <input ref={field} id={id} className="w-full" autoComplete="off" value={text} aria-describedby={`${id}-problem`} aria-invalid={problem !== ''} onChange={event => { setText(event.target.value) }} />
      <p id={`${id}-problem`} role="alert" className="font-semibold">{problem}</p>
    </div>
    <div className="flex gap-4">
      <button type="submit" className="button-main flex-1" aria-disabled={adding}>{t('addExercise.add')}</button>
      <button type="button" className="flex-1" onClick={onCancel}>{t('addExercise.cancel')}</button>
    </div>
  </form>
}
