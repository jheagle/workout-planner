import { hashText } from '../utilities/hashText.ts'
import { canonicalJson } from './canonicalJson.ts'
import type { Change } from './types.ts'

/**
 * A change's hash (SHA-256, in hex), which the next change on its device holds.
 * @param change - The whole change, its own previous hash included: that is what makes it a chain.
 */
export const hashChange = (change: Change): Promise<string> => hashText(canonicalJson(change))
