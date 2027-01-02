import type { ReactNode } from 'react'
import { Component } from 'react'
import { noteProblem } from '../data/problems/noteProblem'
import { t } from '../text/t'

type ProblemScreenProps = { children: ReactNode }

/** Shows the app, or what to do when it broke, where there would be an empty page. React only offers this as a class. */
export default class ProblemScreen extends Component<ProblemScreenProps, { isBroken: boolean }> {
  override state = { isBroken: false }

  static getDerivedStateFromError(): { isBroken: boolean } {
    return { isBroken: true }
  }

  override componentDidCatch(error: unknown): void {
    noteProblem(error)
  }

  override render(): ReactNode {
    if (!this.state.isBroken) return this.props.children
    return <main className="p-4">
      <div role="alert" className="card mx-auto grid max-w-3xl gap-3">
        <h1 className="text-lg font-semibold">{t('problem.title')}</h1>
        <p>{t('problem.app')}</p>
        <button type="button" className="button-main" onClick={() => { window.location.reload() }}>{t('problem.openAgain')}</button>
      </div>
    </main>
  }
}
