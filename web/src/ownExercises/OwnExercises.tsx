import type { ReactNode } from 'react'
import { useEffect, useId, useRef, useState } from 'react'
import type { Exercise, ExerciseId } from '../../../core/src/records/types'
import type { OwnExercises as OwnExercisesData } from '../data/exercises/readOwnExercises'
import { readOwnExercises } from '../data/exercises/readOwnExercises'
import { removeExercise } from '../data/exercises/removeExercise'
import { updateExercise } from '../data/exercises/updateExercise'
import { t } from '../text/t'
import EditExercise from './EditExercise'

type OwnExercisesProps = {
  /** A new number reads the exercises again, after the user's data changed. */
  version: number,
  /** One was changed or removed here. */
  onChanged: () => void
}

/** The exercises the user added, to change or remove. Nothing when there are none. */
export default function OwnExercises({ version, onChanged }: OwnExercisesProps): ReactNode {
  const id = useId()
  const heading = useRef<HTMLHeadingElement>(null)
  const [loaded, setLoaded] = useState<OwnExercisesData>()
  const [failed, setFailed] = useState(false)
  const [editing, setEditing] = useState<ExerciseId>()
  const [message, setMessage] = useState('')

  useEffect(() => {
    let isMounted = true
    readOwnExercises().then(
      found => { if (isMounted) { setLoaded(found); setFailed(false) } },
      () => { if (isMounted) setFailed(true) }
    )
    return () => { isMounted = false }
  }, [version])

  if (failed) return <p role="alert" className="card">{t('ownExercises.loadFailed')}</p>
  if (!loaded || (loaded.own.length === 0 && message === '')) return null

  const close = (done: string): void => {
    setEditing(undefined)
    setMessage(done)
    // The form is gone: keep the place for a keyboard or screen reader
    heading.current?.focus()
  }
  const change = async (action: () => Promise<void>, done: string): Promise<void> => {
    await action()
    setLoaded(await readOwnExercises())
    close(done)
    onChanged()
  }
  const musclesOf = ({ muscles = [] }: Exercise): string => muscles
    .toSorted((a, b) => b.rank - a.rank)
    .flatMap(({ _id }) => loaded.muscles.find(muscle => muscle._id === _id)?.name ?? [])
    .join(', ') || t('ownExercises.noMuscles')

  return <section aria-labelledby={`${id}-heading`} className="card grid gap-2">
    <h2 ref={heading} id={`${id}-heading`} tabIndex={-1} className="text-lg font-semibold">{t('ownExercises.title')}</h2>
    {loaded.own.length > 0 && <p>{t('ownExercises.about')}</p>}
    <p role="status" className="empty:-mt-2">{message}</p>
    <ul className="divide-y divide-rule">
      {loaded.own.map(own => {
        const { exercise } = own
        return <li key={exercise._id}>
          {editing === exercise._id
            ? <EditExercise
                own={own}
                all={loaded.all}
                muscles={loaded.muscles}
                onSave={(name, muscles) => change(() => updateExercise(exercise._id, name, muscles), t('ownExercises.saved', { name }))}
                onRemove={() => change(() => removeExercise(exercise._id), t('ownExercises.removed', { name: exercise.name }))}
                onCancel={() => { close('') }}
              />
            : <div className="flex items-center justify-between gap-4 py-2">
                <div className="min-w-0">
                  <h3 className="font-semibold wrap-anywhere">{exercise.name}</h3>
                  <p className="text-sm text-muted">{musclesOf(exercise)}</p>
                </div>
                <button type="button" className="button-quiet -me-3 shrink-0" aria-label={t('ownExercises.changeOne', { name: exercise.name })} onClick={() => {
                  setMessage('')
                  setEditing(exercise._id)
                }}>{t('ownExercises.change')}</button>
              </div>}
        </li>
      })}
    </ul>
  </section>
}
