import type { ReactNode } from 'react'
import { useState } from 'react'
import { readNumber } from '../../../core/src/utilities/readNumber'
import UnitToggle from '../components/UnitToggle'
import { readPreferredUnit } from '../data/units/readPreferredUnit'
import ExercisePicker from '../logging/ExercisePicker'
import NumberField from '../logging/NumberField'
import { t } from '../text/t'
import QuestionForm from './QuestionForm'
import type { QuestionProps } from './types'

/** Exercises to leave out, and their weight when there's no weigh-in. Both can stay empty. */
export default function AvoidQuestion({ data: { exercises, filters, hasWeighIn }, answers, ...form }: QuestionProps): ReactNode {
  // The goal's lift may have been on the list from before
  const [avoid, setAvoid] = useState((answers.avoid ?? []).filter(id => id !== answers.goal?.exerciseId))
  const [weight, setWeight] = useState(answers.bodyweight ? String(answers.bodyweight.amount) : '')
  const [unit, setUnit] = useState(() => answers.bodyweight?.unit ?? readPreferredUnit())

  return <QuestionForm question="avoid" {...form} read={() => {
    const amount = readNumber(weight)
    if (weight.trim() !== '' && !amount) return { problem: t('questions.avoid.wrongWeight') }
    return { answers: { avoid, bodyweight: amount ? { amount, unit } : undefined } }
  }}>
    <p>{t('questions.avoid.about')}</p>
    <ExercisePicker
      groups={[{ exercises: exercises.filter(({ _id }) => _id !== answers.goal?.exerciseId && !avoid.includes(_id)) }]}
      filters={filters}
      chosen={undefined}
      nameOf={({ name }) => name}
      onChoose={({ _id }) => { setAvoid([...avoid, _id]) }}
    />
    {avoid.length > 0 && <ul aria-label={t('questions.avoid.list')} className="divide-y divide-rule">
      {exercises.filter(({ _id }) => avoid.includes(_id)).map(({ _id, name }) => <li key={_id} className="flex items-center justify-between gap-2">
        <span className="min-w-0 wrap-anywhere">{name}</span>
        <button type="button" className="button-quiet -me-3 shrink-0" aria-label={t('questions.avoid.removeOne', { name })} onClick={() => { setAvoid(avoid.filter(id => id !== _id)) }}>{t('questions.avoid.remove')}</button>
      </li>)}
    </ul>}
    {!hasWeighIn && <div>
      <NumberField label={t('questions.avoid.weight', { unit: t(`units.${unit}`) })} value={weight} step={1} min={0} onChange={setWeight}>
        <UnitToggle legend={t('log.unit')} isLegendHidden unit={unit} onChange={setUnit} />
      </NumberField>
      <p className="mt-1 text-sm text-muted">{t('questions.avoid.why')}</p>
    </div>}
  </QuestionForm>
}
