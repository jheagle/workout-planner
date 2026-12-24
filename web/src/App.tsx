import { useState } from "react"
import UnitSelector from "./components/UnitSelector"
import Backup from "./backup/Backup"
import CopyEntries from "./logging/CopyEntries"
import WorkoutGroups from "./logging/WorkoutGroups"
import NextWorkouts from "./plan/NextWorkouts"
import ProgressCharts from "./progress/ProgressCharts"

export default function App() {
  // A new key makes the log read its entries again, after they changed somewhere else on the page
  const [logVersion, setLogVersion] = useState(0)
  const reloadLog = (): void => { setLogVersion(version => version + 1) }

  // Logging comes first, so it's quick to reach between sets. The plan takes a lot of room: once it's shorter, it could
  // go above, with a "Do this workout" button that fills it in here (WP-26).
  return (
    <main className="mx-auto grid max-w-3xl gap-8 p-4">
      <h1 className="text-2xl font-semibold">Workout Planner</h1>
      <UnitSelector />
      <WorkoutGroups key={logVersion} />
      <NextWorkouts />
      <ProgressCharts />
      <Backup onRestored={reloadLog} />
      <CopyEntries onRemoved={reloadLog} />
    </main>
  )
}
