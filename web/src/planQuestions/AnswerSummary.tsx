import type { ReactNode } from 'react'
import { useEffect, useRef } from 'react'
import type { SetWeight } from '../../../core/src/gym/types'
import { QUESTIONS } from '../../../core/src/planAnswers/openQuestion'
import type { Question } from '../../../core/src/planAnswers/openQuestion'
import type { PlanAnswers } from '../../../core/src/planAnswers/types'
import type { QuestionData } from '../data/plan/readQuestionData'
import { LOCALE } from '../text/locale'
import { t } from '../text/t'
import { weekdayName } from './weekdayName'

type AnswerSummaryProps = {
  data: QuestionData,
  /** All of them answered. */
  answers: PlanAnswers,
  /** The last question was just answered: its button is gone. */
  isFocused: boolean,
  onChange: (question: Question) => void
}

const list = new Intl.ListFormat(LOCALE)
// As it was typed: 82.25 stays 82.25
const weightText = ({ amount, unit }: SetWeight): string => `${String(amount)} ${t(`units.${unit}`)}`

/** Everything that was answered, each with a way to change it. */
export default function AnswerSummary({ data, answers: { goal, liftNow, trainingDays = [], sessionMinutes = 0, equipment = {}, avoid = [], bodyweight }, isFocused, onChange }: AnswerSummaryProps): ReactNode {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => { if (isFocused) heading.current?.focus() }, [isFocused])

  const nameOf = (id: string | undefined): string => data.exercises.find(({ _id }) => _id === id)?.name ?? ''
  const lines: Record<Question, string[]> = {
    goal: [
      ...(goal ? [t('questions.summary.goal', { lift: nameOf(goal.exerciseId), weight: weightText(goal.weight), reps: goal.reps, weeks: t('questions.weeks', { count: goal.weeks }) })] : []),
      ...(liftNow ? [t('questions.summary.now', { weight: weightText(liftNow.weight), reps: liftNow.reps })] : [])
    ],
    week: [t('questions.summary.week', { days: list.format(trainingDays.map(day => weekdayName(day, 'long'))), minutes: t('questions.minutes', { count: sessionMinutes }) })],
    equipment: [data.equipment.every(({ key }) => equipment[key])
      ? t('questions.summary.everything')
      : list.format(data.equipment.filter(({ key }) => equipment[key]).map(({ name }) => name))],
    avoid: [
      avoid.length > 0 ? list.format(avoid.map(nameOf)) : t('questions.summary.nothing'),
      ...(bodyweight && !data.hasWeighIn ? [t('questions.summary.bodyweight', { weight: weightText(bodyweight) })] : [])
    ]
  }
  return <section className="card grid gap-3">
    <h3 ref={heading} tabIndex={-1} className="text-lg font-semibold outline-none">{t('questions.summary.title')}</h3>
    <p>{t('questions.summary.about')}</p>
    <ul className="divide-y divide-rule">
      {QUESTIONS.map(question => <li key={question} className="flex items-start justify-between gap-2 py-2">
        <div className="min-w-0">
          <h4 className="font-semibold">{t(`questions.${question}.title`)}</h4>
          {lines[question].map(line => <p key={line} className="text-sm text-muted">{line}</p>)}
        </div>
        <button type="button" className="button-quiet -me-3 shrink-0" aria-label={t('questions.changeOne', { name: t(`questions.${question}.title`) })} onClick={() => { onChange(question) }}>{t('questions.change')}</button>
      </li>)}
    </ul>
  </section>
}
