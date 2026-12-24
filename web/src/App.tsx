
import UnitSelector from "./components/UnitSelector"
import WorkoutGroups from "./logging/WorkoutGroups"
import NextWorkouts from "./plan/NextWorkouts"
import ProgressCharts from "./progress/ProgressCharts"

export default function App() {
  // Beside NextWorkouts we should have "Start a new workout". This flow allows a user to select the type of workout and start logging.
  
      // Figure out the arrangment of WorkoutGroups + NextWorkouts, it might be more useful for the log to be at the top so it is quicker.
      // But, if they want to do the planned one then it is better at the top. The problem is planned takes up too much space.
      // Likewise, their daily logged could push the plan to the bottom.
  return (
    <main>
      <h1>Workout Planner</h1>
      <UnitSelector />
      <WorkoutGroups />
      <NextWorkouts />
      <ProgressCharts />
    </main>
  )
}
