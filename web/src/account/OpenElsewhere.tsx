import type { ReactNode } from 'react'
import { t } from '../text/t'

/** In place of the app, on a shared computer where another tab has it open but doesn't answer (openSharedComputer). */
export default function OpenElsewhere(): ReactNode {
  return <main className="p-4">
    <div className="card mx-auto grid max-w-3xl gap-3">
      <h1 className="text-lg font-semibold">{t('shared.elsewhereTitle')}</h1>
      <p>{t('shared.elsewhere')}</p>
      <button type="button" className="button-main" onClick={() => { window.location.reload() }}>{t('account.tryAgain')}</button>
    </div>
  </main>
}
