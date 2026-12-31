import { useEffect, useState } from 'react'
import Account from './account/Account'
import { useSignInLink } from './account/useSignInLink'
import UnitSelector from './components/UnitSelector'
import Backup from './backup/Backup'
import Intro from './intro/Intro'
import { isIntroDue, saveIntroSeen } from './intro/introSeen'
import { signOut } from './data/account/account'
import { serverAddress } from './data/account/serverAddress'
import CopyEntries from './logging/CopyEntries'
import type { StartedWorkout } from './data/plan/startedWorkout'
import { readStartedWorkout, saveStartedWorkout } from './data/plan/startedWorkout'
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
import { useSync } from './sync/useSync'
import { t } from './text/t'
import YourData from './yourData/YourData'

/** Start over as a new person, with nothing of the deleted data left in memory. */
const startOver = (): void => {
  window.history.replaceState(null, '', window.location.pathname)
  window.location.reload()
}

const goTo = (screen: MainScreen): void => { window.location.hash = screen }

export default function App() {
  const signInToken = useSignInLink()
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

  // The planned or past day being done
  const [started, setStarted] = useState(readStartedWorkout)
  const start = (workout: StartedWorkout | undefined): void => {
    saveStartedWorkout(workout)
    setStarted(workout)
    if (workout) goTo(HOME_SCREEN)
  }

  const rest = useRest()

  const [syncVersion, setSyncVersion] = useState(0)
  /** Today shows the plan too, and keeps what's in its form. */
  const planChanged = (): void => {
    setSyncVersion(version => version + 1)
    dataChanged()
  }
  const sync = useSync(planChanged)

  // On a new day, yesterday's workout is over, and the plan and the charts start from today
  const today = useToday()
  const [shownDay, setShownDay] = useState(today)
  if (today !== shownDay) {
    setShownDay(today)
    setStarted(readStartedWorkout())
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
        plan: <PlanScreen version={dataVersion} onStart={date => { start({ from: 'plan', date }) }} onPlanned={planChanged} />,
        today: <WorkoutGroups key={logVersion} version={syncVersion} onChanged={dataChanged} started={started} onStart={start} rest={rest} />,
        progress: <ProgressCharts version={dataVersion} onAgain={date => { start({ from: 'past', date }) }} />
      }} />
      {isSettings && <section aria-label={t('screens.settings')} className="relative col-start-1 row-start-1 overflow-y-auto p-4">
        <div className="mx-auto grid max-w-3xl gap-4">
          {/* First, so a sign-in link opens right at its button */}
          {serverAddress() && <Account linkToken={signInToken} sync={sync} onRemoved={startOver} />}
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
            // Whoever uses this phone next isn't this person
            if (serverAddress()) void signOut().catch(() => undefined)
            startOver()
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
