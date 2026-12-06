/**
 * Bodyweight from a Garmin Connect export (WP-9, WP-11): the userBioMetrics file
 * (DI_CONNECT/DI-Connect-Wellness/<id>_userBioMetrics.json) has every weigh-in, in grams. Only the weight and its
 * day are kept; the file's other health values stay out. One entry a day (the day's last weigh-in), in kg to 0.1,
 * which is how Garmin takes it. 2026-12-06.
 * @module garminWeights
 */

/**
 * The weigh-ins in a userBioMetrics export, one a day, oldest first.
 * @param {Array<Object>} entries - the file's JSON
 * @returns {Array<{date: string, weight: string, unit: string, source: string}>} body_weights rows
 */
export const readGarminWeights = entries => {
  const byDay = new Map()
  for (const entry of entries) {
    const grams = entry && entry.weight && entry.weight.weight
    const day = entry && entry.metaData && entry.metaData.calendarDate
    if (!Number.isFinite(grams) || grams <= 0 || typeof day !== 'string') continue
    const date = day.slice(0, 10)
    // calendarDate is local time, so the latest one in a day is the day's last weigh-in
    const earlier = byDay.get(date)
    if (earlier && earlier.at > day) continue
    byDay.set(date, { at: day, grams })
  }
  return [...byDay.entries()]
    .sort(([first], [second]) => first.localeCompare(second))
    .map(([date, { grams }]) => ({ date, weight: String(Math.round(grams / 100) / 10), unit: 'kg', source: 'garmin' }))
}
