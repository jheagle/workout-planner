/**
 * Round numbers for an axis, covering every amount: 60, 65, 70, not 61.3, 66.1.
 * @param least - The smallest amount shown.
 * @param most - The largest.
 * @param count - About how many steps to aim for.
 * @returns The ticks, lowest first; at least two.
 */
export const amountTicks = (least: number, most: number, count = 4): number[] => {
  const rough = (most - least || 1) / count
  const power = 10 ** Math.floor(Math.log10(rough))
  const step = ([1, 2, 5, 10].find(times => times * power >= rough) ?? 10) * power
  const first = Math.floor(least / step)
  const last = Math.max(Math.ceil(most / step), first + 1)
  return Array.from({ length: last - first + 1 }, (_, index) => Number(((first + index) * step).toPrecision(12)))
}
