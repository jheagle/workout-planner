import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { registerServiceWorker } from './offline/registerServiceWorker.ts'
import UpdateNotice from './offline/UpdateNotice.tsx'

const root = document.getElementById('root')
if (!root) throw new Error('No #root element in index.html')

const registration = import.meta.env.PROD ? registerServiceWorker(import.meta.env.BASE_URL) : undefined

createRoot(root).render(
  <StrictMode>
    {registration && <UpdateNotice registration={registration} />}
    <App />
  </StrictMode>,
)
