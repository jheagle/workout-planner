import type { Activity } from './types.ts'

/**
 * One field of an activity as a whole number in our unit, to spread into it; nothing when it's missing or 0, which is
 * what the exports give for what wasn't measured.
 * @param name - the field
 * @param value - as the export has it
 * @param unit - how many of the export's units make one of ours
 */
export const measured = <Name extends keyof Activity>(name: Name, value: number | null | undefined, unit = 1): Partial<Record<Name, number>> => {
  const amount = Math.round((value ?? 0) / unit)
  return amount > 0 ? { [name]: amount } as Partial<Record<Name, number>> : {}
}
