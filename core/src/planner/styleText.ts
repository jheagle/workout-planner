/**
 * How a person can say they train, in the app's fixed words: each has the sentence the model reads. A profile names the
 * words, so nobody's own text reaches the model (WP-35, design D6). WP-21 adds more styles here.
 */
export const PLAN_STYLES = {
  'full-body': 'Full body every session.',
  'two-hard-sets': 'Usually 2 hard sets per exercise, taken near failure (about 1 rep left).',
  'third-set-when-useful': 'A third set only to find the weight on a new machine, on a strong day, or as a lighter back-off set at the end.'
}

const isStyle = (word: unknown): word is keyof typeof PLAN_STYLES => typeof word === 'string' && Object.hasOwn(PLAN_STYLES, word)

/**
 * A profile's style words as the sentences the model reads. Checked here and not only by type, since this is the last stop
 * before text leaves the device: anything that isn't one of PLAN_STYLES is refused instead of sent.
 * @param words
 * @returns '' when there are none
 */
export const styleText = (words: unknown = []): string => {
  if (!Array.isArray(words)) throw new Error('profile.style must be a list of words from PLAN_STYLES, not text')
  return words.map((word: unknown) => {
    if (!isStyle(word)) throw new Error(`"${String(word)}" isn't a training style; the styles: ${Object.keys(PLAN_STYLES).join(', ')}`)
    return PLAN_STYLES[word]
  }).join(' ')
}
