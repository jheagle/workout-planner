import type { ReactNode } from 'react'
import { useId, useState } from 'react'
import { isLoaded } from '../../../core/src/gym/isLoaded'
import type { EquipmentKey, LoadSteps } from '../../../core/src/gym/types'
import type { PlanAnswers } from '../../../core/src/planAnswers/types'
import { usualEquipment } from '../../../core/src/planAnswers/usualEquipment'
import { formatAmount } from '../../../core/src/units/formatAmount'
import { readPreferredUnit } from '../data/units/readPreferredUnit'
import { LOCALE } from '../text/locale'
import { t } from '../text/t'
import EquipmentWeights from './EquipmentWeights'
import QuestionForm from './QuestionForm'
import type { QuestionProps } from './types'

/** The ones most exercises need. The rest is under a button, but never what the goal needs. */
const FIRST_SHOWN = 8

const weightsText = ({ unit, min, step, max }: LoadSteps): string => {
  const values = { unit: t(`units.${unit}`), min: formatAmount(min), step: String(step) }
  return max === undefined ? t('questions.equipment.from', values) : t('questions.equipment.fromTo', { ...values, max: formatAmount(max) })
}

/** What there is to train with. A gym starts with everything, a home with nothing. */
export default function EquipmentQuestion({ data, answers, ...form }: QuestionProps): ReactNode {
  const id = useId()
  const [place, setPlace] = useState<'gym' | 'home'>()
  const [equipment, setEquipment] = useState<PlanAnswers['equipment']>(answers.equipment)
  const [isAll, setIsAll] = useState(false)
  /** The one whose weights are open, and whether what's typed there can be right. */
  const [open, setOpen] = useState<{ key: EquipmentKey, isWrong: boolean }>()

  const goalId = answers.goal?.exerciseId
  const goalLift = data.exercises.find(({ _id }) => _id === goalId)
  const needs = goalId ? data.needsOf(goalId) : []
  const shown = data.equipment.filter(({ key }, index) => isAll || index < FIRST_SHOWN || needs.includes(key))
  const nameOf = (key: EquipmentKey): string => data.equipment.find(one => one.key === key)?.name ?? key

  const read = (): ReturnType<Parameters<typeof QuestionForm>[0]['read']> => {
    if (!equipment) return { problem: t('questions.equipment.noPlace') }
    if (open?.isWrong) return { problem: t('questions.equipment.wrongOne', { name: nameOf(open.key) }) }
    const missing = needs.filter(key => !equipment[key])
    return missing.length === 0
      ? { answers: { equipment } }
      : { problem: t('questions.equipment.missing', { lift: goalLift?.name ?? '', names: new Intl.ListFormat(LOCALE).format(missing.map(nameOf)) }) }
  }
  const pick = (picked: 'gym' | 'home'): void => {
    setPlace(picked)
    setOpen(undefined)
    // Weights they changed stay as they are
    setEquipment(picked === 'home' ? {} : { ...Object.fromEntries(data.equipment.map(({ key }) => [key, usualEquipment(key, readPreferredUnit())])), ...equipment })
  }
  const tick = (key: EquipmentKey, isTicked: boolean): void => {
    if (open?.key === key) setOpen(undefined)
    const others = Object.fromEntries(Object.entries(equipment ?? {}).filter(([other]) => other !== key))
    setEquipment(isTicked ? { ...others, [key]: usualEquipment(key, readPreferredUnit()) } : others)
  }

  return <QuestionForm question="equipment" read={read} {...form}>
    <fieldset className="grid">
      <legend className="mb-1 font-semibold">{t('questions.equipment.where')}</legend>
      {(['gym', 'home'] as const).map(each => <label key={each} className="flex min-h-11 items-center">
        <input type="radio" className="shrink-0" name={id} checked={place === each} onChange={() => { pick(each) }} />
        <span>{t(`questions.equipment.${each}`)}</span>
      </label>)}
    </fieldset>
    {equipment && <fieldset>
      <legend className="mb-1 font-semibold">{t('questions.equipment.what')}</legend>
      <ul className="divide-y divide-rule">
        {shown.map(({ key, name }) => {
          const one = equipment[key]
          const isOpen = open?.key === key
          return <li key={key}>
            <div className="flex items-center justify-between gap-2">
              <label className="flex min-h-11 min-w-0 items-center py-1">
                <input type="checkbox" className="shrink-0" checked={one !== undefined} onChange={event => { tick(key, event.target.checked) }} />
                <span>{name}{isLoaded(one) && <span className="block text-sm text-muted">{weightsText(one)}</span>}</span>
              </label>
              {isLoaded(one) && <button
                type="button"
                className="button-quiet -me-3 shrink-0"
                aria-expanded={isOpen}
                aria-label={t('questions.equipment.changeOne', { name })}
                onClick={() => { setOpen(isOpen ? undefined : { key, isWrong: false }) }}
              >{t(isOpen ? 'questions.equipment.close' : 'questions.change')}</button>}
            </div>
            {isOpen && isLoaded(one) && <EquipmentWeights load={one} onChange={load => {
              setOpen({ key, isWrong: load === null })
              if (load) setEquipment({ ...equipment, [key]: load })
            }} />}
          </li>
        })}
      </ul>
      {shown.length < data.equipment.length && <button type="button" className="button-quiet -ms-3" onClick={() => { setIsAll(true) }}>{t('questions.equipment.all', { count: data.equipment.length })}</button>}
    </fieldset>}
  </QuestionForm>
}
