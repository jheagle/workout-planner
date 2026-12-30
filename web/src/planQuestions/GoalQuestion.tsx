import type { ReactNode } from 'react'
import { useId, useState } from 'react'
import { localDate } from '../../../core/src/dates/localDate'
import type { SetWeight } from '../../../core/src/gym/types'
import { LIMITS } from '../../../core/src/planner/checks/limits'
import { readPreferredUnit } from '../data/units/readPreferredUnit'
import ExercisePicker from '../logging/ExercisePicker'
import { formatLine } from '../logging/format/formatLine'
import { t } from '../text/t'
import QuestionForm from './QuestionForm'
import { readSet } from './readSet'
import type { SetFields } from './readSet'
import SetField from './SetField'
import type { QuestionProps } from './types'

const USUAL_REPS = 5
const USUAL_WEEKS = 8
const WEEKS = Array.from({ length: LIMITS.maxWeeks - LIMITS.minWeeks + 1 }, (_, index) => LIMITS.minWeeks + index)

const fieldsOf = (set: { weight: SetWeight, reps: number } | undefined): SetFields => set
  ? { weight: String(set.weight.amount), unit: set.weight.unit, reps: String(set.reps) }
  : { weight: '', unit: readPreferredUnit(), reps: String(USUAL_REPS) }

/** The lift to get better at, and what they lift now when their log doesn't say. */
export default function GoalQuestion({ data: { lifts, filters, isLogged }, answers: { goal, liftNow }, ...form }: QuestionProps): ReactNode {
  const id = useId()
  const [lift, setLift] = useState(() => lifts.all.find(({ _id }) => _id === goal?.exerciseId))
  const [target, setTarget] = useState(() => fieldsOf(goal))
  const [weeks, setWeeks] = useState(goal?.weeks ?? USUAL_WEEKS)
  const [now, setNow] = useState(() => fieldsOf(liftNow?.exerciseId === goal?.exerciseId ? liftNow : undefined))
  const isAsked = lift !== undefined && !isLogged(lift._id)

  const read = (): ReturnType<Parameters<typeof QuestionForm>[0]['read']> => {
    if (!lift) return { problem: t('questions.goal.noLift') }
    const wanted = readSet(target)
    if (!wanted) return { problem: t('questions.goal.noTarget', { most: LIMITS.maxGoalReps }) }
    const answered = { goal: { exerciseId: lift._id, ...wanted, weeks } }
    if (!isAsked) return { answers: { ...answered, liftNow: undefined } }
    const current = readSet(now)
    return current
      ? { answers: { ...answered, liftNow: { exerciseId: lift._id, ...current, date: localDate() } } }
      : { problem: t('questions.goal.noNow', { most: LIMITS.maxGoalReps }) }
  }

  return <QuestionForm question="goal" read={read} {...form}>
    <p>{t('questions.goal.about')}</p>
    <ExercisePicker
      groups={lifts.most.length > 0
        ? [{ label: t('questions.goal.most'), exercises: lifts.most }, { label: t('questions.goal.others'), exercises: lifts.all.filter(each => !lifts.most.includes(each)) }]
        : [{ exercises: lifts.all }]}
      filters={filters}
      chosen={lift}
      nameOf={({ name }) => name}
      onChoose={chosen => {
        // What they lift now was about the other one
        if (chosen !== lift) setNow(fieldsOf(undefined))
        setLift(chosen)
      }}
    />
    {lift?.lastSession && <p className="text-sm text-muted">{t('log.lastTime', { date: lift.lastSession.date, lines: lift.lastSession.lines.map(line => formatLine(line, readPreferredUnit())).join(', ') })}</p>}
    {isAsked && <div className="grid gap-2">
      <SetField legend={t('questions.goal.now')} fields={now} onChange={setNow} />
      <p className="text-sm text-muted">{t('questions.goal.new')}</p>
    </div>}
    <SetField legend={t('questions.goal.target')} fields={target} onChange={setTarget} />
    <div>
      <label htmlFor={`${id}-weeks`} className="field-label">{t('questions.goal.weeks')}</label>
      <select id={`${id}-weeks`} className="w-full" value={weeks} onChange={event => { setWeeks(Number(event.target.value)) }}>
        {WEEKS.map(count => <option key={count} value={count}>{t('questions.weeks', { count })}</option>)}
      </select>
    </div>
  </QuestionForm>
}
