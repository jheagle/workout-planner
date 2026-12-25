import type { ReactNode } from 'react'
import { useEffect, useId, useRef, useState } from 'react'
import { exerciseMuscles } from '../../../core/src/exercises/exerciseMuscles'
import { LONGEST_NAME, readExerciseName } from '../../../core/src/exercises/readExerciseName'
import type { MuscleByExercise } from '../../../core/src/records/types'
import type { OwnExerciseInUse, OwnExercises } from '../data/exercises/readOwnExercises'
import { t } from '../text/t'

type EditExerciseProps = Pick<OwnExercises, 'all' | 'muscles'> & {
  own: OwnExerciseInUse,
  /** Stores it. When it fails, what was typed and picked stays. */
  onSave: (name: string, muscles: MuscleByExercise[]) => Promise<void>,
  onRemove: () => Promise<void>,
  onCancel: () => void
}

/** Rename an exercise the user added, pick its muscles, or remove it. */
export default function EditExercise({ own: { exercise, use }, all, muscles, onSave, onRemove, onCancel }: EditExerciseProps): ReactNode {
  const id = useId()
  const field = useRef<HTMLInputElement>(null)
  const picked = (exercise.muscles ?? []).toSorted((a, b) => b.rank - a.rank).map(({ _id }) => _id)
  const [name, setName] = useState(exercise.name)
  const [main, setMain] = useState(picked[0])
  const [others, setOthers] = useState(picked.slice(1))
  const [problem, setProblem] = useState('')
  const [failure, setFailure] = useState('')
  const [isBusy, setIsBusy] = useState(false)

  // The button that opened this is gone
  useEffect(() => { field.current?.focus() }, [])

  /** Does one thing at a time. When it works, this form is closed. */
  const run = async (action: () => Promise<void>, failed: string): Promise<void> => {
    if (isBusy) return
    setFailure('')
    setIsBusy(true)
    try {
      await action()
    } catch {
      setFailure(failed)
      setIsBusy(false)
    }
  }

  const save = async (): Promise<void> => {
    const read = readExerciseName(name, all.filter(({ _id }) => _id !== exercise._id))
    if (!('name' in read)) {
      setProblem('existing' in read
        ? t('ownExercises.taken', { name: read.existing.name })
        : t(`addExercise.problem.${read.problem}`, { longest: LONGEST_NAME }))
      field.current?.focus()
      return
    }
    setProblem('')
    await run(() => onSave(read.name, exerciseMuscles(main, others)), t('ownExercises.saveFailed'))
  }

  return <form aria-label={t('ownExercises.changeOne', { name: exercise.name })} className="grid gap-4 py-4" onSubmit={event => { event.preventDefault(); void save() }}>
    <div>
      <label htmlFor={`${id}-name`} className="field-label">{t('addExercise.name')}</label>
      <input ref={field} id={`${id}-name`} className="w-full" autoComplete="off" value={name} aria-describedby={`${id}-problem`} aria-invalid={problem !== ''} onChange={event => { setName(event.target.value) }} />
      <p id={`${id}-problem`} role="alert" className="font-semibold">{problem}</p>
    </div>
    <div>
      <label htmlFor={`${id}-main`} className="field-label">{t('ownExercises.main')}</label>
      <select id={`${id}-main`} className="w-full" value={main ?? ''} onChange={event => { setMain(muscles.find(({ _id }) => _id === event.target.value)?._id) }}>
        <option value="">{t('ownExercises.notPicked')}</option>
        {muscles.map(muscle => <option key={muscle._id} value={muscle._id}>{muscle.name}</option>)}
      </select>
    </div>
    {main && <fieldset>
      <legend className="field-label">{t('ownExercises.others')}</legend>
      <div className="max-h-[40dvh] overflow-y-auto rounded-lg border border-edge px-3">
        {muscles.filter(({ _id }) => _id !== main).map(muscle => <label key={muscle._id} className="flex min-h-11 items-center">
          <input type="checkbox" className="shrink-0" checked={others.includes(muscle._id)} onChange={event => {
            setOthers(event.target.checked ? [...others, muscle._id] : others.filter(other => other !== muscle._id))
          }} />
          {muscle.name}
        </label>)}
      </div>
    </fieldset>}
    <p role="alert" className="font-semibold empty:-mt-4">{failure}</p>
    <div className="flex gap-4">
      <button type="submit" className="button-main flex-1" aria-disabled={isBusy}>{t('ownExercises.save')}</button>
      <button type="button" className="flex-1" onClick={onCancel}>{t('ownExercises.cancel')}</button>
    </div>
    {use
      ? <p className="text-sm text-muted">{t(`ownExercises.use.${use}`)}</p>
      : <button type="button" className="button-danger justify-self-start" aria-disabled={isBusy} onClick={() => {
          if (window.confirm(t('ownExercises.confirmRemove', { name: exercise.name }))) void run(onRemove, t('ownExercises.removeFailed'))
        }}>{t('ownExercises.remove')}</button>}
  </form>
}
