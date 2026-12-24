import type { ReactNode } from 'react'
import { useEffect, useId, useState } from 'react'
import { localDate } from '../../../core/src/dates/localDate'
import { smoothPoints } from '../../../core/src/progress/smoothPoints'
import { splitPoints } from '../../../core/src/progress/splitPoints'
import type { ProgressData, ProgressPoint } from '../../../core/src/progress/types'
import { trainingWeeks } from '../../../core/src/progress/trainingWeeks'
import { weightPhases } from '../../../core/src/progress/weightPhases'
import { convertWeight } from '../../../core/src/units/convertWeight'
import { fetchProgress } from '../data/progress/fetchProgress'
import { readPreferredUnit } from '../data/units/readPreferredUnit'
import MuscleSetsTable from './MuscleSetsTable'
import ProgressChart from './ProgressChart'
import TrainingDaysChart from './TrainingDaysChart'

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
  // The lift with the most to show comes first
  const [liftId, setLiftId] = useState(() => progress.lifts.toSorted((a, b) => b.points.length - a.points.length)[0]?._id)
  const lift = progress.lifts.find(({ _id }) => _id === liftId)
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
      <label htmlFor={selectId}>Exercise </label>
      <select id={selectId} value={lift._id} onChange={event => { setLiftId(progress.lifts.find(({ _id }) => _id === event.target.value)?._id) }}>
        {progress.lifts.map(({ _id, name }) => <option key={_id} value={_id}>{name}</option>)}
      </select>
      <ProgressChart key={lift._id} title={`${lift.name}: estimated one-rep max`} points={liftPoints} trend={liftTrend} phases={phases} newMachine={lift.newMachine} unit={unit} />
    </>}
    <ProgressChart title="Body weight" points={bodyWeight} trend={weightTrend} phases={phases} unit={unit} />
    {hasTraining && <TrainingDaysChart weeks={weeks} lastOther={other.at(-1)} />}
    {lifting.length > 0 && progress.muscles.length > 0 && <MuscleSetsTable muscles={progress.muscles} weeks={weeks.slice(-MUSCLE_WEEKS_SHOWN).map(({ week }) => week)} />}
    {!lift && !bodyWeight.length && !hasTraining && <p>Nothing logged yet</p>}
  </>
}

/** Strength on each lift and body weight over time, with the cuts and bulks shaded (WP-13), the days trained,
 * and each muscle's sets (WP-82). */
export default function ProgressCharts(): ReactNode {
  const [progress, setProgress] = useState<ProgressData | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let isMounted = true
    fetchProgress().then(
      data => { if (isMounted) setProgress(data) },
      () => { if (isMounted) setFailed(true) }
    )
    return () => { isMounted = false }
  }, [])

  return <section>
    <h2 className="text-xl font-semibold">Progress</h2>
    {failed && <p>Unable to load progress.</p>}
    {!failed && !progress && <p>Loading progress...</p>}
    {progress && <LoadedCharts progress={progress} />}
  </section>
}
