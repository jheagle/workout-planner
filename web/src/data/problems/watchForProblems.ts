import { noteProblem } from './noteProblem'

/** Note every error that nothing else in the app handled. A screen that can't be drawn goes through ../../problems/ProblemScreen. */
export const watchForProblems = (): void => {
  window.addEventListener('error', ({ error }: ErrorEvent) => {
    // Browsers also send harmless notices this way, with no error in them
    if (error) noteProblem(error)
  })
  window.addEventListener('unhandledrejection', ({ reason }) => { noteProblem(reason) })
}
