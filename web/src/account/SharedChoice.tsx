import type { ReactNode } from 'react'
import { useId } from 'react'
import { t } from '../text/t'

/** Before signing in: whether others use this computer. */
export default function SharedChoice({ isShared, onChange }: { isShared: boolean, onChange: (isShared: boolean) => void }): ReactNode {
  const id = useId()
  return <div>
    <label className="flex min-h-11 items-center gap-2">
      <input type="checkbox" className="shrink-0" aria-describedby={id} checked={isShared} onChange={event => { onChange(event.target.checked) }} />
      {t('shared.choice')}
    </label>
    <p id={id} className="text-sm text-muted">{t('shared.about')}</p>
  </div>
}
