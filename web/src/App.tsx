import { useEffect, useState } from 'react'
import type { DateString } from '../../core/src/dates/types'
import UnitSelector from './components/UnitSelector'
import Backup from './backup/Backup'
import Intro from './intro/Intro'
import { isIntroDue, saveIntroSeen } from './intro/introSeen'
import CopyEntries from './logging/CopyEntries'
import { readStartedDay, saveStartedDay } from './data/plan/startedDay'
import WorkoutGroups from './logging/WorkoutGroups'
import PlanScreen from './plan/PlanScreen'
import Privacy from './privacy/Privacy'
import OwnExercises from './ownExercises/OwnExercises'
import ProgressCharts from './progress/ProgressCharts'
import RestBar from './rest/RestBar'
import RestSelector from './rest/RestSelector'
import { useRest } from './rest/useRest'
import BottomBar from './screens/BottomBar'
import type { MainScreen, Screen } from './screens/screens'
import { HOME_SCREEN } from './screens/screens'
import SwipeScreens from './screens/SwipeScreens'
import TopBar from './screens/TopBar'
import { useScreen } from './screens/useScreen'
import { useToday } from './screens/useToday'
import { t } from './text/t'
import YourData from './yourData/YourData'

const goTo = (screen: MainScreen): void => { window.location.hash = screen }

export default function App() {
  const screen = useScreen()
  const isSettings = screen === 'settings'
  const isPrivacy = screen === 'privacy'
  // The main screen behind Settings and the privacy page
  const [mainScreen, setMainScreen] = useState<MainScreen>(HOME_SCREEN)
  if (!isSettings && !isPrivacy && screen !== mainScreen) setMainScreen(screen)
  // Where the privacy page was opened from
  const [beforePrivacy, setBeforePrivacy] = useState<Screen>(HOME_SCREEN)
  if (!isPrivacy && screen !== beforePrivacy) setBeforePrivacy(screen)

  // A new key makes the log read its entries again, after they changed somewhere else in the app
  const [logVersion, setLogVersion] = useState(0)
  // A new one makes the charts and the plan read the user's data again. They keep what was picked in them
  const [dataVersion, setDataVersion] = useState(0)
  const dataChanged = (): void => { setDataVersion(version => version + 1) }
  const reloadLog = (): void => {
    setLogVersion(version => version + 1)
    dataChanged()
  }

  // The planned day being done
  const [startedDay, setStartedDay] = useState(readStartedDay)
  const startDay = (day: DateString | undefined): void => {
    saveStartedDay(day)
    setStartedDay(day)
    if (day) goTo(HOME_SCREEN)
  }

  const rest = useRest()

  // On a new day, yesterday's planned day is over, and the plan and the charts start from today
  const today = useToday()
  const [shownDay, setShownDay] = useState(today)
  if (today !== shownDay) {
    setShownDay(today)
    setStartedDay(readStartedDay())
    dataChanged()
  }

  const [isIntro, setIsIntro] = useState(false)
  useEffect(() => { void isIntroDue().then(due => { if (due) setIsIntro(true) }) }, [])
  const closeIntro = (): void => {
    saveIntroSeen()
    setIsIntro(false)
  }

  return <>
    <TopBar back={isPrivacy ? beforePrivacy : isSettings ? mainScreen : undefined} />
    <main className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)]">
      <SwipeScreens current={mainScreen} isCovered={isSettings || isPrivacy} onSwiped={goTo} content={{
        plan: <PlanScreen version={dataVersion} onStart={startDay} />,
        today: <WorkoutGroups key={logVersion} onChanged={dataChanged} startedDay={startedDay} onStartDay={startDay} rest={rest} />,
        progress: <ProgressCharts version={dataVersion} />
      }} />
      {isSettings && <section aria-label={t('screens.settings')} className="relative col-start-1 row-start-1 overflow-y-auto p-4">
        <div className="mx-auto grid max-w-3xl gap-4">
          <div className="card grid gap-4"><UnitSelector /><RestSelector /></div>
          <OwnExercises version={dataVersion} onChanged={reloadLog} />
          <Backup onRestored={reloadLog} />
          <div className="card grid justify-items-start gap-1 py-2">
            <button type="button" className="button-quiet px-0" onClick={() => {
              // The tour points at parts of Today
              goTo(HOME_SCREEN)
              setIsIntro(true)
            }}>{t('settings.showTour')}</button>
            <a href="#privacy" className="flex min-h-11 items-center font-medium text-accent">{t('screens.privacy')}</a>
          </div>
          <details>
            <summary className="cursor-pointer px-1 py-3 font-medium text-accent">{t('settings.more')}</summary>
            <CopyEntries onRemoved={reloadLog} />
          </details>
          <YourData version={dataVersion} onBackup={dataChanged} onDeleted={() => {
            // Start over as a new person, with nothing of the old data left in memory
            window.history.replaceState(null, '', window.location.pathname)
            window.location.reload()
          }} />
        </div>
      </section>}
      {isPrivacy && <section aria-label={t('screens.privacy')} className="relative col-start-1 row-start-1 overflow-y-auto p-4 motion-safe:scroll-smooth">
        <Privacy />
      </section>}
    </main>
    <RestBar rest={rest} />
    <BottomBar current={screen} />
    {/* Its first step links to the privacy page, and it's there again after */}
    {isIntro && !isPrivacy && <Intro onClose={closeIntro} onRestore={() => {
      closeIntro()
      window.location.hash = 'settings'
    }} />}
  </>
}
