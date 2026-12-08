/**
 * Workouts typed into Instagram captions (WP-11), as rows the history review reads like Strava's. Captions come
 * from an Instagram data download (posts.json's "Caption" labels, plus reels), gathered into
 * [{date, timestamp, text}]. A trip post written later starts with the day it is about ("March 12"): that day is
 * the workout's. Only captions that type out weights or sets are kept, and runs, weigh-ins and meals are left out.
 * @module instagramCaptions
 */

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december']

/**
 * The day a caption is about: a first line like "March 12" names it (in the year it was posted, or the year
 * before when that month is later than the post); one about yesterday or last night means the day before;
 * otherwise the day it was posted.
 * @param {{date: string, text: string}} caption
 * @returns {string} 'YYYY-MM-DD'
 */
export const captionDay = ({ date, text }) => {
  const first = String(text).split(/\r?\n/)[0]
  // "Yesterday general workout", "Last night: home push workout": the day before ("Yesterday ... Today I" is today)
  if (/\byesterday\b|\blast night\b/i.test(first) && !/\btoday\b/i.test(first)) {
    const day = new Date(`${date}T12:00:00Z`)
    day.setUTCDate(day.getUTCDate() - 1)
    return day.toISOString().slice(0, 10)
  }
  const match = /^\s*([a-z]+)\s+(\d{1,2})\s*$/i.exec(first)
  const month = match ? MONTHS.indexOf(match[1].toLowerCase()) : -1
  if (month === -1) return date
  const [year, postMonth] = date.split('-').map(Number)
  const day = Number(match[2])
  if (day < 1 || day > 31) return date
  return `${month + 1 > postMonth ? year - 1 : year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

const TYPED = /\d\s*lbs?\b|\d\s*kg\b|\b\d+\s*x\s*\d+\b/i
const RUN = /\/km\b|\btreadmill\b|\bsprints?\b|\btrack\b/i
// Weigh-ins and meals carry lbs and numbers too
const NOT_A_WORKOUT = /\bweigh[- ]?in\b|\bcheck in at\b|\bcalories\b/i

/**
 * Captions as activity rows in the shape history-review reads from Strava's CSV.
 * @param {Array<{date: string, timestamp: number, text: string}>} captions
 * @returns {Array<Object>} {'Activity Type', 'Activity ID', 'Activity Name', 'Activity Description', date}
 */
export const captionRows = captions => captions
  .filter(caption => TYPED.test(caption.text) && !RUN.test(caption.text) && !NOT_A_WORKOUT.test(caption.text))
  .map(caption => ({
    'Activity Type': 'Weight Training',
    'Activity ID': `instagram-${caption.timestamp}`,
    'Activity Name': String(caption.text).split(/\r?\n/)[0].slice(0, 80),
    'Activity Description': caption.text,
    date: captionDay(caption)
  }))
