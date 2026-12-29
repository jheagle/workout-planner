import type { ReactNode } from 'react'
import { useState } from 'react'
import type { SyncState } from '../data/sync/autoSync'
import { isSharedComputer } from '../data/shared/tabKey'
import { readConnection, readWifiOnly, saveWifiOnly } from '../data/sync/wifiOnly'
import type { TextKey } from '../text/catalog'
import { LOCALE } from '../text/locale'
import { t } from '../text/t'
import type { Sync } from './useSync'

const TEXTS: Record<Exclude<SyncState, 'done'>, TextKey> = {
  off: 'account.notSynced',
  syncing: 'sync.syncing',
  wifi: 'sync.wifi',
  unreachable: 'sync.unreachable',
  signedOut: 'sync.signedOut',
  failed: 'sync.failed'
}

/** How syncing with the account is going, and what to choose about it. */
export default function SyncStatus({ sync: { state, doneAt, run } }: { sync: Sync }): ReactNode {
  const [isWifiOnly, setIsWifiOnly] = useState(readWifiOnly)
  return <div className="grid justify-items-start gap-1">
    <p role="status" className="text-sm text-muted">{state === 'done'
      ? t('sync.done', { time: doneAt?.toLocaleTimeString(LOCALE, { timeStyle: 'short' }) ?? '' })
      : t(TEXTS[state])}</p>
    {isSharedComputer() && state !== 'done' && state !== 'syncing' && <p className="font-semibold">{t('shared.unsent')}</p>}
    {state !== 'off' && <>
      <button type="button" className="button-quiet px-0" aria-disabled={state === 'syncing'} onClick={() => { if (state !== 'syncing') run() }}>{t('sync.now')}</button>
      {readConnection() && <label className="flex min-h-11 items-center gap-2">
        <input type="checkbox" className="shrink-0" checked={isWifiOnly} onChange={({ target: { checked } }) => {
          saveWifiOnly(checked)
          setIsWifiOnly(checked)
          if (!checked) run()
        }} />
        {t('sync.wifiOnly')}
      </label>}
    </>}
  </div>
}
