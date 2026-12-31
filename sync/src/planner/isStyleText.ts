import { PLAN_STYLES } from '../../../core/src/planner/styleText.ts'

/** Whether a text is only the app's own sentences about how someone trains (styleText), or empty. */
export const isStyleText = (text: string): boolean =>
  Object.values(PLAN_STYLES).reduce((left, sentence) => left.replace(sentence, ''), text).trim() === ''
