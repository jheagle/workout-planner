import type { ReactNode } from 'react'
import { useEffect, useRef, useState } from 'react'
import { localDate } from '../../../core/src/dates/localDate'
import type { DateString } from '../../../core/src/dates/types'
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
import MadePlanCard from './MadePlanCard'
import MakePlan from './MakePlan'
import type { PlanChoice } from './MakePlan'
import MakingPlan from './MakingPlan'
import type { QuestionProps } from './types'
import { useMakePlan } from './useMakePlan'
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

/** The questions before a plan, having it made, and using it. They can stop at any of them and go on later. */
export default function PlanQuestions({ version, plannedUntil, onUsed }: {
  /** A new number reads the user's data again, after it changed. */
  version: number,
  /** The last day of the plan they have now, if there is one. */
  plannedUntil?: DateString | undefined,
  /** The plan that was made is the one they have now. */
  onUsed: () => void
}): ReactNode {
  const [data, setData] = useState<QuestionData>()
  const [failed, setFailed] = useState(false)
  const [question, setQuestion] = useState<Question>()
  /** A question was answered or left here, so the focus has to go somewhere. */
  const [wasAsked, setWasAsked] = useState(false)
  /** The first day of the plan, as they filled it in. */
  const [day, setDay] = useState<string>()
  /** They went back from the plan that was made to their answers. */
  const [isBack, setIsBack] = useState(false)
  const [saveProblem, setSaveProblem] = useState('')
  const { isMaking, advice, problem, make, stop, forget } = useMakePlan(data !== undefined, madePlan => {
    setData(current => current && { ...current, madePlan })
    setIsBack(false)
  })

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

  const { answers, madePlan } = data
  const ask = (next: Question | undefined): void => {
    forget()
    setWasAsked(true)
    setQuestion(next)
  }
  const save = async (changed: PlanAnswers): Promise<void> => {
    await savePlanAnswers(changed)
    setData(current => current && { ...current, answers: { ...current.answers, ...changed } })
  }

  if (question) {
    const Form = FORMS[question]
    return <Form
      key={question}
      data={data}
      answers={answers}
      onSave={save}
      onNext={changed => { ask(nextOpen({ ...answers, ...changed }, data) ?? undefined) }}
      onBack={() => { ask(QUESTIONS[QUESTIONS.indexOf(question) - 1]) }}
    />
  }

  if (isMaking) return <MakingPlan onStop={stop} />
  if (madePlan && !isBack) {
    return <MadePlanCard madePlan={madePlan} exercises={data.exercises} wanted={answers.goal} isFocused={wasAsked} plannedUntil={plannedUntil} onUsed={onUsed} onBack={() => {
      setWasAsked(true)
      setIsBack(true)
    }} />
  }

  const open = nextOpen(answers, data)
  const { goal, trainingDays } = answers
  if (open || !goal || !trainingDays) return <Start isAgain={goal !== undefined} isFocused={wasAsked} onStart={() => { ask(open ?? 'goal') }} />

  const makeWith = async ({ startDate, changes, isOwnDecision = false }: PlanChoice): Promise<void> => {
    setWasAsked(true)
    setSaveProblem('')
    try {
      if (changes) await save({ goal: { ...goal, ...changes } })
    } catch {
      setSaveProblem(t('questions.saveFailed'))
      return
    }
    await make(startDate, isOwnDecision)
  }
  return <AnswerSummary data={data} answers={answers} isFocused={wasAsked && !advice} onChange={ask}>
    <MakePlan goal={goal} trainingDays={trainingDays} day={day} onDay={setDay} advice={advice} problem={saveProblem || problem} onMake={choice => { void makeWith(choice) }} />
  </AnswerSummary>
}
