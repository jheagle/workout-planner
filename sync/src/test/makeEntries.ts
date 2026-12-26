import { randomBytes } from 'node:crypto'
import type { UUID } from '../../../core/src/records/types.ts'
import type { Entry } from '../entries/types.ts'

/** A device's entries numbered from..to, holding random bytes: to the server a sealed change is no different. */
export const makeEntries = (device: UUID, from: number, to: number, size = 40): Entry[] =>
  Array.from({ length: to - from + 1 }, (_, index) => ({ device, number: from + index, iv: randomBytes(12), data: randomBytes(size) }))
