import type { ReactNode } from 'react'
import { useEffect, useId, useState } from 'react'
import type { DateString } from '../../../core/src/dates/types'
import { localDate } from '../../../core/src/dates/localDate'
import { FEWEST_DAYS } from '../../../core/src/progress/progressData'
import { smoothPoints } from '../../../core/src/progress/smoothPoints'
import { splitPoints } from '../../../core/src/progress/splitPoints'
import type { ProgressData, ProgressPoint } from '../../../core/src/progress/types'
import { trainingWeeks } from '../../../core/src/progress/trainingWeeks'
import { weightPhases } from '../../../core/src/progress/weightPhases'
import { convertWeight } from '../../../core/src/units/convertWeight'
import { readProgress } from '../data/progress/readProgress'
import { readPreferredUnit } from '../data/units/readPreferredUnit'
import NextStep from '../screens/NextStep'
import PastWorkouts from './PastWorkouts'
import ExampleChart from './ExampleChart'
import MuscleSetsTable from './MuscleSetsTable'
import ProgressChart from './ProgressChart'
import TrainingDaysChart from './TrainingDaysChart'
import { t } from '../text/t'

/** How far the trends look each way. A lift is done every week or two; most days have a weigh-in. */
const LIFT_TREND_DAYS = 28
const WEIGHT_TREND_DAYS = 14
/** Body weight has to turn by this share to start a new phase. */
const PHASE_CHANGE = 0.015
/** Half a year: the bars stay wide enough to tell apart on a phone. */
const WEEKS_SHOWN = 26
/** As many columns as a phone has room for. */
const MUSCLE_WEEKS_SHOWN = 12

function LoadedCharts({ progress }: { progress: ProgressData }): ReactNode {
  const selectId = useId()
  const [pickedId, setPickedId] = useState('')
  // Until one is picked, the lift with the most to show
  const lift = progress.lifts.find(({ _id }) => _id === pickedId) ?? progress.lifts.toSorted((a, b) => b.points.length - a.points.length)[0]
  const unit = readPreferredUnit()
  const shown = (points: ProgressPoint[]): ProgressPoint[] =>
    points.map(({ date, amount }) => ({ date, amount: convertWeight(amount, progress.unit, unit) }))
  const bodyWeight = shown(progress.bodyWeight)
  const weightTrend = smoothPoints(bodyWeight, WEIGHT_TREND_DAYS)
  const phases = weightPhases(weightTrend, PHASE_CHANGE)
  const { lifting, other } = progress.activeDays
  const hasTraining = lifting.length > 0 || other.length > 0
  const weeks = trainingWeeks(progress.activeDays, localDate(), WEEKS_SHOWN)
  const liftPoints = shown(lift?.points ?? [])
  // Each machine has its own trend: its numbers don't compare with the last one's
  const liftTrend = splitPoints(liftPoints, lift?.newMachine ?? []).flatMap(piece => smoothPoints(piece, LIFT_TREND_DAYS))

  return <>
    {lift && <>
      <div>
        <label htmlFor={selectId} className="field-label">{t('progress.exercise')}</label>
        <select id={selectId} className="w-full" value={lift._id} onChange={event => { setPickedId(event.target.value) }}>
          {progress.lifts.map(({ _id, name }) => <option key={_id} value={_id}>{name}</option>)}
        </select>
      </div>
      <ProgressChart key={lift._id} title={t('progress.oneRepMax', { name: lift.name })} points={liftPoints} trend={liftTrend} phases={phases} newMachine={lift.newMachine} unit={unit} />
    </>}
    <ProgressChart title={t('progress.bodyWeight')} points={bodyWeight} trend={weightTrend} phases={phases} unit={unit} />
    {hasTraining && <TrainingDaysChart weeks={weeks} lastOther={other.at(-1)} />}
    {lifting.length > 0 && progress.muscles.length > 0 && <MuscleSetsTable muscles={progress.muscles} weeks={weeks.slice(-MUSCLE_WEEKS_SHOWN).map(({ week }) => week)} />}
    {!lift && hasTraining && <div className="card grid gap-3">
      <p><strong>{t('first.soon')}</strong> {t('progress.needsDays', { days: FEWEST_DAYS })}</p>
      <ExampleChart />
    </div>}
    {!lift && !bodyWeight.length && !hasTraining && <div className="card grid gap-3">
      <p>{t('first.progress')}</p>
      <ExampleChart />
      <NextStep screen="today">{t('first.log')}</NextStep>
    </div>}
  </>
}

/** Strength on each lift and body weight over time, with the cuts and bulks shaded (WP-13), the days trained,
 * and each muscle's sets (WP-82).
 * @param props.version - A new number reads the data again, after it changed.
 * @param props.onAgain - Do a past day's workout again. */
export default function ProgressCharts({ version = 0, onAgain }: { version?: number, onAgain: (date: DateString) => void }): ReactNode {
  const [progress, setProgress] = useState<ProgressData | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let isMounted = true
    readProgress().then(
      data => { if (isMounted) setProgress(data) },
      () => { if (isMounted) setFailed(true) }
    )
    return () => { isMounted = false }
  }, [version])

  return <section className="grid grid-cols-[minmax(0,1fr)] gap-4">
    <h2 className="text-xl font-semibold">{t('progress.title')}</h2>
    <PastWorkouts version={version} onAgain={onAgain} />
    {failed && <p>{t('progress.loadFailed')}</p>}
    {!failed && !progress && <p>{t('progress.loading')}</p>}
    {progress && <LoadedCharts progress={progress} />}
  </section>
}
