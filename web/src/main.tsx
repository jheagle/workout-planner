import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import OpenElsewhere from './account/OpenElsewhere.tsx'
import { openSharedComputer } from './data/shared/openSharedComputer.ts'
import { watchForProblems } from './data/problems/watchForProblems.ts'
import { registerServiceWorker } from './offline/registerServiceWorker.ts'
import UpdateNotice from './offline/UpdateNotice.tsx'
import ProblemScreen from './problems/ProblemScreen.tsx'

watchForProblems()

const root = document.getElementById('root')
if (!root) throw new Error('No #root element in index.html')

const registration = import.meta.env.PROD ? registerServiceWorker(import.meta.env.BASE_URL) : undefined

// If that fails, the app opens and says itself what doesn't work
void openSharedComputer().catch(() => true).then(isHere => {
  createRoot(root).render(
    <StrictMode>
      {registration && <UpdateNotice registration={registration} />}
      {/* The update notice stays outside: a new version may be what fixes it */}
      <ProblemScreen>{isHere ? <App /> : <OpenElsewhere />}</ProblemScreen>
    </StrictMode>,
  )
})
