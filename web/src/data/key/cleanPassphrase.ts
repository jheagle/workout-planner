/**
 * A passphrase as it's used: phones add a space after a word, and write an é in more than one way. Capitals do matter.
 * This is part of the format: changing it locks people out.
 */
export const cleanPassphrase = (text: string): string => text.normalize('NFKC').trim().replace(/\s+/g, ' ')
