import UnitSelector from "./components/UnitSelector"
import Backup from "./backup/Backup"
import CopyEntries from "./logging/CopyEntries"
import WorkoutGroups from "./logging/WorkoutGroups"
import NextWorkouts from "./plan/NextWorkouts"
import ProgressCharts from "./progress/ProgressCharts"

export default function App() {
  // Logging comes first, so it's quick to reach between sets. The plan takes a lot of room: once it's shorter, it could
  // go above, with a "Do this workout" button that fills it in here (WP-26).
  return (
    <main className="mx-auto grid max-w-3xl gap-8 p-4">
      <h1 className="text-2xl font-semibold">Workout Planner</h1>
      <UnitSelector />
      <WorkoutGroups />
      <NextWorkouts />
      <ProgressCharts />
      <Backup />
      <CopyEntries />
    </main>
  )
}
