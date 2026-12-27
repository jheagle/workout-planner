import type { ReactNode } from 'react'
import { useId, useState } from 'react'
import { readRestScreen, readRestSound, saveRestScreen, saveRestSound } from '../data/rest/restChoices'
import { readRestLength, REST_LENGTHS, saveRestLength } from '../data/rest/restLength'
import { t } from '../text/t'
import { formatRest } from './formatRest'
import { playRestSound, prepareRestSound } from './restSound'

/** How long to rest after each save, or no timer, and what the phone does meanwhile. Remembered on this device; a rest that's running stays as it is. */
export default function RestSelector(): ReactNode {
  const id = useId()
  const [length, setLength] = useState(readRestLength)
  const [hasSound, setHasSound] = useState(readRestSound)
  const [staysOn, setStaysOn] = useState(readRestScreen)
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
    {length > 0 && <>
      <label className="flex min-h-11 items-center gap-2">
        <input type="checkbox" className="shrink-0" aria-describedby={`${id}-sound`} checked={hasSound} onChange={({ target: { checked } }) => {
          saveRestSound(checked)
          setHasSound(checked)
          if (!checked) return
          // So it's clear what it sounds like, and whether it can be heard
          prepareRestSound()
          void playRestSound()
        }} />
        {t('rest.sound')}
      </label>
      <p id={`${id}-sound`} className="text-sm text-muted">{t('rest.soundHint')}</p>
      {'wakeLock' in navigator && <label className="flex min-h-11 items-center gap-2">
        <input type="checkbox" className="shrink-0" checked={staysOn} onChange={({ target: { checked } }) => {
          saveRestScreen(checked)
          setStaysOn(checked)
        }} />
        {t('rest.screen')}
      </label>}
    </>}
  </div>
}
