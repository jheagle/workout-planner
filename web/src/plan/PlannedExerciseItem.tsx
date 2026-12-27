import type { MouseEvent, ReactNode } from 'react'
import { useRef } from 'react'
import { countSets } from '../../../core/src/logging/countSets'
import type { LoggedLine } from '../../../core/src/logging/types'
import type { ExerciseToDo } from '../../../core/src/plan/exercisesToDo'
import type { WeightUnit } from '../../../core/src/units/types'
import { formatLine } from '../logging/format/formatLine'
import PlannedExerciseLine from './PlannedExerciseLine'
import SetList from './SetList'
import { t } from '../text/t'

/** A second tap this soon is still the first one: the button stands for the next set already. */
const DOUBLE_TAP_MS = 500

/** What was done for an exercise to do today, and the name of what it was: its own, or another's done in its place. */
export type DoneExercise = { name: string, lines: readonly LoggedLine[] }

type PlannedExerciseItemProps = {
  exercise: ExerciseToDo,
  done: DoneExercise | undefined,
  unit: WeightUnit,
  /** The one to do now: its sets are listed, and its button stands out. */
  isCurrent: boolean,
  /** A set of it was the last thing logged, so it can be taken back. */
  canUndo: boolean,
  isSaving: boolean,
  /** The id of the button that opens the form. */
  changeId: string,
  onSet: () => void,
  onAllSets: () => void,
  onUndo: () => void,
  onToggleForm: () => void,
  /** The form to log a set another way, while it's open. */
  form: ReactNode
}

/** One exercise of the workout being done: a button for each set, then what else can be done with it. */
export default function PlannedExerciseItem({ exercise, done, unit, isCurrent, canUndo, isSaving, changeId, onSet, onAllSets, onUndo, onToggleForm, form }: PlannedExerciseItemProps): ReactNode {
  const { name } = exercise
  const sets = countSets(exercise.lines)
  const lines = done?.lines ?? []
  const setsDone = countSets(lines)
  const isLogged = setsDone >= sets
  const isOpen = Boolean(form)
  const lastTap = useRef(-Infinity)
  const tapped = ({ timeStamp }: MouseEvent, action: () => void): void => {
    if (timeStamp - lastTap.current < DOUBLE_TAP_MS) return
    lastTap.current = timeStamp
    action()
  }
  const labelled = (action: string): { 'aria-label': string, children: string } => ({ 'aria-label': t('plan.action', { action, name }), children: action })

  return <li className="grid gap-2 py-3">
    <PlannedExerciseLine name={name} amount={exercise.lines.map(line => formatLine(line, unit)).join(', ')} />
    {done && done.name !== name && !isLogged && <span className="text-sm">{t('plan.instead', { name: done.name })}</span>}
    {!isLogged && (isCurrent || setsDone > 0) && <SetList exercise={exercise} lines={lines} unit={unit} />}
    <span className="flex flex-wrap items-center gap-2">
      {isLogged && <span className="me-2 font-semibold text-accent">{t(done && done.name !== name ? 'plan.loggedOther' : 'plan.logged', { name: done?.name ?? '' })}</span>}
      {!isLogged && !isOpen && <>
        <button type="button" className={isCurrent ? 'button-main' : 'button-tint'} aria-disabled={isSaving} onClick={event => { tapped(event, onSet) }} {...labelled(t('plan.setDone', { number: setsDone + 1 }))} />
        {setsDone === 0 && sets > 1 && <button type="button" className="button-quiet" aria-disabled={isSaving} onClick={onAllSets} {...labelled(t('plan.allSets', { count: sets }))} />}
      </>}
      <button id={changeId} type="button" className="button-quiet" aria-expanded={isOpen} onClick={onToggleForm} {...labelled(t(isOpen ? 'plan.cancel' : isLogged ? 'plan.addLine' : 'plan.change'))} />
      {canUndo && setsDone > 0 && !isOpen && <button type="button" className="button-quiet" aria-disabled={isSaving} onClick={event => { tapped(event, onUndo) }} {...labelled(t('plan.undoSet', { number: setsDone }))} />}
    </span>
    {isOpen && <div className="my-2 border-s-4 border-rule ps-3">{form}</div>}
  </li>
}
