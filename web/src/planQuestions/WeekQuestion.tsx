import type { ReactNode } from 'react'
import { useId, useState } from 'react'
import { t } from '../text/t'
import QuestionForm from './QuestionForm'
import type { QuestionProps } from './types'
import { weekdayName } from './weekdayName'

const DAYS = [1, 2, 3, 4, 5, 6, 7]
const MINUTES = [30, 45, 60, 90]
const CHOICE = 'grid min-h-11 cursor-pointer place-items-center rounded-lg border border-edge bg-card px-1 has-checked:border-accent has-checked:bg-tint has-checked:font-semibold has-checked:text-accent has-focus-visible:outline-2 has-focus-visible:outline-accent'

/** The days there are to train, and how long. Nothing is picked for them. */
export default function WeekQuestion({ answers, onSave, onNext, onBack }: QuestionProps): ReactNode {
  const id = useId()
  const [days, setDays] = useState(answers.trainingDays ?? [])
  const [minutes, setMinutes] = useState(answers.sessionMinutes)

  return <QuestionForm question="week" onSave={onSave} onNext={onNext} onBack={onBack} read={() => {
    if (days.length === 0) return { problem: t('questions.week.noDays') }
    if (!minutes) return { problem: t('questions.week.noMinutes') }
    return { answers: { trainingDays: days.toSorted((a, b) => a - b), sessionMinutes: minutes } }
  }}>
    <fieldset>
      <legend className="mb-2 font-semibold">{t('questions.week.days')}</legend>
      <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
        {DAYS.map(day => <label key={day} className={CHOICE}>
          <input type="checkbox" className="sr-only" aria-label={weekdayName(day, 'long')} checked={days.includes(day)} onChange={event => {
            setDays(event.target.checked ? [...days, day] : days.filter(other => other !== day))
          }} />
          {weekdayName(day, 'short')}
        </label>)}
      </div>
    </fieldset>
    <fieldset>
      <legend className="mb-2 font-semibold">{t('questions.week.minutes')}</legend>
      <div className="grid grid-cols-4 gap-2">
        {MINUTES.map(length => <label key={length} className={CHOICE}>
          <input type="radio" className="sr-only" name={id} aria-label={t('questions.minutes', { count: length })} checked={minutes === length} onChange={() => { setMinutes(length) }} />
          {length}
        </label>)}
      </div>
    </fieldset>
  </QuestionForm>
}
