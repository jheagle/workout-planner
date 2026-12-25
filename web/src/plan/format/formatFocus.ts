import type { WorkoutFocus } from '../../../../core/src/records/types'
import { LOCALE } from '../../text/locale'
import { t } from '../../text/t'

/** What a workout is mostly for: "Legs and glutes", or "Full body". */
export const formatFocus = (focus: WorkoutFocus): string => {
  if (typeof focus === 'string') return t(`focus.${focus}`)
  const [first, second] = focus
  const text = second ? t('focus.two', { first: t(`focus.${first}`), second: t(`focus.${second}`) }) : t(`focus.${first}`)
  return text.charAt(0).toLocaleUpperCase(LOCALE) + text.slice(1)
}
