/**
 * Reading workouts typed out as text, the way Joshua wrote them in Strava descriptions (WP-11):
 * "MTS Row: 95lbs, 3x8", "Cable Chest Flys: 60lbs, 10; 65lbs, 2x8", "Pull-ups: 3x12", "Leg Press: 90kg, 3x12".
 * The parser reads only that strict shape; any other line with an exercise and numbers is left for the model
 * (workoutTextModel.js) and checked after, and prose is skipped.
 * @module workoutText
 */

/**
 * @typedef {Object} SetGroup
 * @property {number} sets
 * @property {(number|null)} reps - null for a hold
 * @property {(number|null)} seconds - a hold's time
 * @property {(number|null)} weight - as typed
 * @property {(string|null)} unit - 'lbs' or 'kg' when there is a weight
 */

const WEIGHT = /^(\d+(?:\.\d+)?)\s*(lbs?|kg)$/i
const SETS_REPS = /^(\d+)\s*x\s*(\d+)(?:\s*reps?)?$/i
const REPS = /^(\d+)(?:\s*reps?)?$/i
const SETS_SECONDS = /^(?:(\d+)\s*x\s*)?(\d+)\s*(?:s|sec|secs|seconds?)$/i

const CLOCK = /^(?:(\d+)\s*x\s*)?(\d+):([0-5]\d)$/i

/**
 * One piece of work: "3x8", "10", "2x 30 seconds", "0:20", "5x0:30".
 * @param {string} work
 * @returns {(Object|null)} {sets, reps, seconds}
 */
const readWork = work => {
  let match = CLOCK.exec(work)
  if (match) return { sets: Number(match[1] || 1), reps: null, seconds: Number(match[2]) * 60 + Number(match[3]) }
  match = SETS_SECONDS.exec(work)
  if (match) return { sets: Number(match[1] || 1), reps: null, seconds: Number(match[2]) }
  match = SETS_REPS.exec(work)
  if (match) return { sets: Number(match[1]), reps: Number(match[2]), seconds: null }
  match = REPS.exec(work)
  if (match) return { sets: 1, reps: Number(match[1]), seconds: null }
  return null
}

/**
 * One part of a line after the colon: an optional weight, then one or more pieces of work, comma separated:
 * "95lbs, 3x8", "70lbs, 8, 6", "2x10, 6, 4", "0:20". A weight carries over to the parts after it until another
 * weight is given ("60lbs, 10; 2x8"): that is how the lines read.
 * @param {string} part
 * @param {{weight: (number|null), unit: (string|null)}} carried
 * @returns {(SetGroup[]|null)} null when the part isn't in the strict shape
 */
const readPart = (part, carried) => {
  const pieces = part.split(',').map(piece => piece.replace(/\(PR\)/gi, '').trim()).filter(Boolean)
  let { weight, unit } = carried
  const typed = pieces.length ? WEIGHT.exec(pieces[0]) : null
  if (typed) {
    weight = Number(typed[1])
    unit = typed[2].toLowerCase().startsWith('kg') ? 'kg' : 'lbs'
    pieces.shift()
  }
  if (!pieces.length) return null
  const groups = []
  for (const piece of pieces) {
    const work = readWork(piece)
    if (!work) return null
    groups.push({ ...work, weight, unit })
  }
  return groups
}

/**
 * Read one line. Returns the exercise and its set groups; `{skip: true}` for a line that isn't an exercise (prose,
 * a heading, blank); `{unread: true}` for a line that looks like an exercise but isn't in the strict shape.
 * @param {string} line
 * @returns {({name: string, groups: SetGroup[]}|{skip: true}|{unread: true, name: string})}
 */
export const parseWorkoutLine = line => {
  const text = line.trim()
  const colon = text.indexOf(':')
  if (colon < 1 || !/\d/.test(text.slice(colon))) return { skip: true }
  const name = text.slice(0, colon).trim()
  // A long "name" is a sentence that happens to hold a colon and a number
  if (name.length > 60 || name.split(/\s+/).length > 8) return { skip: true }
  const groups = []
  let carried = { weight: null, unit: null }
  for (const part of text.slice(colon + 1).split(';')) {
    const read = readPart(part, carried)
    if (!read) return { unread: true, name }
    carried = { weight: read[0].weight, unit: read[0].unit }
    groups.push(...read)
  }
  return { name, groups }
}

/**
 * Read a whole description: the exercises the parser read, the lines left for the model, in order.
 * @param {string} text
 * @returns {{exercises: Array<{line: number, name: string, groups: SetGroup[]}>, unread: Array<{line: number, text: string}>}}
 */
export const parseWorkoutText = text => {
  const exercises = []
  const unread = []
  String(text || '').split(/\r?\n/).forEach((line, index) => {
    const read = parseWorkoutLine(line)
    if (read.skip) return
    if (read.unread) unread.push({ line: index, text: line.trim() })
    else exercises.push({ line: index, ...read })
  })
  return { exercises, unread }
}

/**
 * Lines that aren't exercises but carry a weight for the session ("With 20lbs(9kg) weighted vest") or an exercise in
 * another shape ("120lbs 3x10", "12 Barbell curls, 45lbs"). When a log has one, the whole log goes to the model, so
 * the weight isn't lost from the exercises it applies to.
 * @param {string} text
 * @returns {Array<{line: number, text: string}>}
 */
export const contextLines = text => String(text || '').split(/\r?\n/)
  .map((line, index) => ({ line: index, text: line.trim() }))
  .filter(each => parseWorkoutLine(each.text).skip && /\d+(?:\.\d+)?\s*(?:lbs?|kg)\b|\bvest\b|\bbelt\b/i.test(each.text))

/**
 * A name reduced for matching: lower case, letters and digits only, a plural 's' dropped from each word.
 * "Pull-ups" and "pull up" both become "pull up".
 * @param {string} name
 * @returns {string}
 */
export const nameKey = name => String(name || '')
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, ' ')
  .trim()
  .split(' ')
  .map(word => word.length > 2 && word.endsWith('s') && !word.endsWith('ss') ? word.slice(0, -1) : word)
  .join(' ')
