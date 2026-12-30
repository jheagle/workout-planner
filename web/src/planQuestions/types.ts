import type { PlanAnswers } from '../../../core/src/planAnswers/types'
import type { QuestionData } from '../data/plan/readQuestionData'

export type QuestionProps = {
  data: QuestionData,
  /** What's answered so far, this question's too. */
  answers: PlanAnswers,
  /** Stores this question's answers. When it fails, what was filled in stays. */
  onSave: (answers: PlanAnswers) => Promise<void>,
  onNext: (answers: PlanAnswers) => void,
  onBack: () => void
}
