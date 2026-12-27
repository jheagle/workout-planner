import type { ReactNode } from 'react'
import { useId, useState } from 'react'
import { readRestLength, REST_LENGTHS, saveRestLength } from '../data/rest/restLength'
import { t } from '../text/t'
import { formatRest } from './formatRest'

/** How long to rest after each save, or no timer. Remembered on this device; a rest that's running stays as it is. */
export default function RestSelector(): ReactNode {
  const id = useId()
  const [length, setLength] = useState(readRestLength)
  return <div className="grid justify-items-start gap-1">
    <label htmlFor={id} className="field-label mb-0">{t('rest.setting')}</label>
    <select id={id} aria-describedby={`${id}-hint`} value={length} onChange={event => {
      const chosen = Number(event.target.value)
      saveRestLength(chosen)
      setLength(chosen)
    }}>
      {REST_LENGTHS.map(each => <option key={each} value={each}>{each ? t('rest.minutes', { time: formatRest(each) }) : t('rest.off')}</option>)}
    </select>
    <p id={`${id}-hint`} className="text-sm text-muted">{t('rest.hint')}</p>
  </div>
}
