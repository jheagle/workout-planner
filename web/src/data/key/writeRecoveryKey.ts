import { CHECK_BYTES, SECRET_BYTES, alphabet } from './alphabet'

/**
 * A recovery key as text: the secret and a check for typos, as 55 letters and digits in groups of four.
 * @param secret - 32 random bytes. Without it, new ones.
 */
export const writeRecoveryKey = async (secret = crypto.getRandomValues(new Uint8Array(SECRET_BYTES))): Promise<string> => {
  const check = new Uint8Array(await crypto.subtle.digest('SHA-256', secret)).subarray(0, CHECK_BYTES)
  const bits = [...secret, ...check].map(byte => byte.toString(2).padStart(8, '0')).join('')
  const characters = (bits.match(/.{1,5}/g) ?? []).map(five => alphabet[parseInt(five.padEnd(5, '0'), 2)])
  return (characters.join('').match(/.{1,4}/g) ?? []).join('-')
}
