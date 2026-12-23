import NextWorkouts from "./plan/NextWorkouts"
import UnitSelector from "./components/UnitSelector"
import ProgressCharts from "./progress/ProgressCharts"

export default function App() {
  // Beside NextWorkouts we should have "Start a new workout". This flow allows a user to select the type of workout and start logging.
  return (
    <main>
      <h1>Workout Planner</h1>
      <UnitSelector />
      <NextWorkouts />
      <ProgressCharts />
    </main>
  )
}
