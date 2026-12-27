/**
 * Lower is better. A typo costs more than any other difference, so names without one always come first. A word that's
 * about the exercise and not in its name comes after the ones that are.
 */
const COST = { exact: 0, start: 1, inside: 2, about: 10, typo: 100 }

/** How many typos a word this long may have: none in a short one, where one letter makes another word (leg, lat). */
const typosAllowed = (word: string): number => word.length < 4 ? 0 : word.length < 8 ? 1 : 2

/**
 * The words of a text, without accents, capitals or punctuation: "Captain's" is one word, "Pull-ups" is two. The wide
 * letters of a Chinese keyboard become plain ones, and its characters are their own word: "普pull" is two.
 */
const wordsOf = (text: string): string[] => text.normalize('NFKD').replace(/[\u0300-\u036f'’]/g, '').toLowerCase().match(/[\p{Script=Latin}\p{N}]+|[^\P{L}\p{Script=Latin}]+/gu) ?? []

const isLatin = (word: string): boolean => /[\p{Script=Latin}\p{N}]/u.test(word)

/** What was typed, without a character left over from a Chinese keyboard, unless there's nothing else or a name has one. */
const typedWords = (text: string, exercises: readonly { name: string }[]): string[] => {
  const words = wordsOf(text)
  const latin = words.filter(isLatin)
  if (latin.length === 0 || latin.length === words.length) return words
  return exercises.every(({ name }) => wordsOf(name).every(isLatin)) ? latin : words
}

/** The fewest typos between what was typed and any start of the word, since the rest may not be typed yet. */
const typosFromStart = (typed: string, word: string): number => {
  let beforeLast: number[] = []
  let last = Array.from({ length: word.length + 1 }, (_, index) => index)
  for (let i = 1; i <= typed.length; i++) {
    const row = [i]
    for (let j = 1; j <= word.length; j++) {
      const isSame = typed[i - 1] === word[j - 1]
      const isSwapped = i > 1 && j > 1 && typed[i - 1] === word[j - 2] && typed[i - 2] === word[j - 1]
      row.push(Math.min(
        (last[j] ?? Infinity) + 1,
        (row[j - 1] ?? Infinity) + 1,
        (last[j - 1] ?? Infinity) + (isSame ? 0 : 1),
        isSwapped ? (beforeLast[j - 2] ?? Infinity) + 1 : Infinity
      ))
    }
    beforeLast = last
    last = row
  }
  return Math.min(...last)
}

const costOf = (typed: string, word: string): number => {
  if (typed === word) return COST.exact
  if (word.startsWith(typed)) return COST.start
  if (word.includes(typed)) return COST.inside
  const typos = typosFromStart(typed, word)
  return typos <= typosAllowed(typed) ? typos * COST.typo : Infinity
}

/**
 * Find exercises by what's typed so far. Every word has to fit the name or the exercise's search words, in any order,
 * and may be only its start, or have a typo. "pullup" finds "Pull-ups".
 * @param text - What was typed. With no words in it, every exercise fits.
 * @param exercises - The exercises to search.
 * @returns The ones that fit, the best first; equally good ones stay in the order given. Only the ones with the fewest
 * typos, so a word typed right brings no lookalikes.
 */
export const searchExercises = <T extends { name: string, searchWords?: string }>(text: string, exercises: readonly T[]): T[] => {
  const typed = typedWords(text, exercises)
  if (typed.length === 0) return [...exercises]
  const found = exercises.map(exercise => {
    const words = wordsOf(exercise.name)
    const joined = words.slice(1).map((word, index) => `${words[index] ?? ''}${word}`)
    const about = wordsOf(exercise.searchWords ?? '')
    const cost = typed.reduce((sum, word) => sum + Math.min(
      ...[...words, ...joined].map(each => costOf(word, each)),
      ...about.map(each => costOf(word, each) + COST.about)
    ), 0)
    return { exercise, cost, typos: Math.floor(cost / COST.typo) }
  }).filter(({ cost }) => Number.isFinite(cost))
  const fewest = Math.min(...found.map(({ typos }) => typos))
  return found
    .filter(({ typos }) => typos === fewest)
    .toSorted((a, b) => a.cost - b.cost)
    .map(({ exercise }) => exercise)
}
