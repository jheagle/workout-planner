import type { ReactNode } from 'react'
import { useEffect, useRef, useState } from 'react'
import { localDate } from '../../../core/src/dates/localDate'
import { openQuestion, QUESTIONS } from '../../../core/src/planAnswers/openQuestion'
import type { Question } from '../../../core/src/planAnswers/openQuestion'
import type { PlanAnswers } from '../../../core/src/planAnswers/types'
import type { QuestionData } from '../data/plan/readQuestionData'
import { readQuestionData } from '../data/plan/readQuestionData'
import { savePlanAnswers } from '../data/plan/savePlanAnswers'
import { t } from '../text/t'
import AnswerSummary from './AnswerSummary'
import AvoidQuestion from './AvoidQuestion'
import EquipmentQuestion from './EquipmentQuestion'
import GoalQuestion from './GoalQuestion'
import type { QuestionProps } from './types'
import WeekQuestion from './WeekQuestion'

const FORMS: Record<Question, (props: QuestionProps) => ReactNode> = {
  goal: GoalQuestion,
  week: WeekQuestion,
  equipment: EquipmentQuestion,
  avoid: AvoidQuestion
}

/** The first question that isn't answered yet, with what's known about the goal's lift. */
const nextOpen = (answers: PlanAnswers, { isLogged, needsOf }: QuestionData): Question | null => {
  const id = answers.goal?.exerciseId
  return openQuestion(answers, { isLogged: id !== undefined && isLogged(id), needs: id ? needsOf(id) : [] }, localDate())
}

type StartProps = {
  /** Some are answered already. */
  isAgain: boolean,
  /** Back from the first question: its button is gone. */
  isFocused: boolean,
  onStart: () => void
}

/** What the questions are for, and the way in. */
function Start({ isAgain, isFocused, onStart }: StartProps): ReactNode {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => { if (isFocused) heading.current?.focus() }, [isFocused])
  return <div className="card grid gap-4">
    <h3 ref={heading} tabIndex={-1} className="font-semibold outline-none">{t('questions.start.title')}</h3>
    <p>{t('questions.start.about')}</p>
    <button type="button" className="button-main" onClick={onStart}>{t(isAgain ? 'questions.start.goOn' : 'questions.start.start')}</button>
  </div>
}

/** The questions before a first plan. They can stop at any of them and go on later. */
export default function PlanQuestions({ version }: {
  /** A new number reads the user's data again, after it changed. */
  version: number
}): ReactNode {
  const [data, setData] = useState<QuestionData>()
  const [failed, setFailed] = useState(false)
  const [question, setQuestion] = useState<Question>()
  /** A question was answered or left here, so the focus has to go somewhere. */
  const [wasAsked, setWasAsked] = useState(false)

  useEffect(() => {
    let isMounted = true
    readQuestionData(localDate()).then(
      read => { if (isMounted) { setData(read); setFailed(false) } },
      () => { if (isMounted) setFailed(true) }
    )
    return () => { isMounted = false }
  }, [version])

  if (failed) return <p role="alert" className="card">{t('questions.loadFailed')}</p>
  if (!data) return <p>{t('plan.loading')}</p>

  const { answers } = data
  const ask = (next: Question | undefined): void => {
    setWasAsked(true)
    setQuestion(next)
  }

  if (question) {
    const Form = FORMS[question]
    return <Form
      key={question}
      data={data}
      answers={answers}
      onSave={async changed => {
        await savePlanAnswers(changed)
        setData(current => current && { ...current, answers: { ...current.answers, ...changed } })
      }}
      onNext={changed => { ask(nextOpen({ ...answers, ...changed }, data) ?? undefined) }}
      onBack={() => { ask(QUESTIONS[QUESTIONS.indexOf(question) - 1]) }}
    />
  }

  const open = nextOpen(answers, data)
  if (!open) return <AnswerSummary data={data} answers={answers} isFocused={wasAsked} onChange={ask} />
  return <Start isAgain={answers.goal !== undefined} isFocused={wasAsked} onStart={() => { ask(open) }} />
}
