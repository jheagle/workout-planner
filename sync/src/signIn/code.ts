import { randomInt } from 'node:crypto'

/** No vowels, so no words, and nothing that looks like something else: 0, 1, I, L and O. */
const LETTERS = 'BCDFGHJKMNPQRSTVWXYZ23456789'
const LENGTH = 8

/**
 * A new code to type in. Six digits would be too few: someone who keeps asking for codes for an address and guesses
 * would have a fair chance in a year.
 */
export const makeCode = (length = LENGTH): string => Array.from({ length }, () => LETTERS.charAt(randomInt(LETTERS.length))).join('')

/** A code in two halves, to read it over more easily. */
export const showCode = (code: string): string => `${code.slice(0, LENGTH / 2)}-${code.slice(LENGTH / 2)}`

/** A code as someone typed it: small letters, spaces and dashes are fine. */
export const readCode = (typed: string): string => typed.toUpperCase().replace(/[\s\u2010-\u2015-]/g, '')
