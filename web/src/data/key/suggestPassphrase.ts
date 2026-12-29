import { WORDS } from './words'

/** With this many, nobody can guess it, even with a copy of the locked key (web/README.md, "A passphrase"). */
const COUNT = 6

/** The first number that would make some words come up more often than others. */
const END = Math.floor(2 ** 16 / WORDS.length) * WORDS.length

const randomWord = (): string => {
  for (;;) {
    const [number = END] = crypto.getRandomValues(new Uint16Array(1))
    if (number < END) return WORDS[number % WORDS.length] ?? ''
  }
}

/** A new passphrase of random words, with spaces between them. */
export const suggestPassphrase = (): string => Array.from({ length: COUNT }, randomWord).join(' ')
