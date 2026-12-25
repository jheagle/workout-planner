import type { ReactNode } from 'react'
import { addDays } from '../../../core/src/dates/addDays'
import { localDate } from '../../../core/src/dates/localDate'
import type { ProgressPoint } from '../../../core/src/progress/types'
import { smoothPoints } from '../../../core/src/progress/smoothPoints'
import { convertWeight } from '../../../core/src/units/convertWeight'
import Example from '../components/Example'
import { readPreferredUnit } from '../data/units/readPreferredUnit'
import { t } from '../text/t'
import ProgressChart from './ProgressChart'

/** Made up, in kg: a beginner's three months, with good and less good days, once a week. */
const AMOUNTS = [40, 42, 41, 44, 45, 44, 47, 49, 48, 50, 53, 52, 55]
const TREND_DAYS = 28

/** What a strength chart looks like, for people who don't have one yet. */
export default function ExampleChart(): ReactNode {
  const unit = readPreferredUnit()
  const today = localDate()
  const points = AMOUNTS.map((amount, week): ProgressPoint => ({
    date: addDays(today, -7 * (AMOUNTS.length - 1 - week)),
    amount: convertWeight(amount, 'kg', unit)
  }))
  return <Example caption={t('example.chart')}>
    <ProgressChart title={t('progress.oneRepMax', { name: t('example.exercise') })} points={points} trend={smoothPoints(points, TREND_DAYS)} phases={[]} unit={unit} />
  </Example>
}
