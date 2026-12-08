/**
 * The lines of a typed workout the parser couldn't read (workoutText.js), read by a model and then checked by code
 * (WP-11): the model proposes the sets, and every number it gives must be in the line it read, so it can't invent a
 * weight or a rep count. What fails a check goes to the review file instead of the database.
 * @module workoutTextModel
 */

export const READER = { model: 'claude-haiku-5-5', effort: 'medium' }

const group = {
  type: 'object',
  properties: {
    sets: { type: 'integer' },
    reps: { anyOf: [{ type: 'integer' }, { type: 'null' }], description: 'Reps per set; null for a hold.' },
    seconds: { anyOf: [{ type: 'integer' }, { type: 'null' }], description: 'A hold\'s time per set, in seconds.' },
    weight: { anyOf: [{ type: 'number' }, { type: 'null' }], description: 'As typed; for two dumbbells or kettlebells ("2x50lbs"), the weight of one.' },
    unit: { anyOf: [{ type: 'string', enum: ['lbs', 'kg'] }, { type: 'null' }] },
    note: { anyOf: [{ type: 'string' }, { type: 'null' }], description: 'Anything that matters and isn\'t a number above: warm-up, per leg, left/right, assisted, a range.' }
  },
  required: ['sets', 'reps', 'seconds', 'weight', 'unit', 'note'],
  additionalProperties: false
}

export const readerSchema = {
  type: 'object',
  properties: {
    lines: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          line: { type: 'integer', description: 'The line number given.' },
          name: { type: 'string', description: 'The exercise name as written, without notes in brackets.' },
          groups: { type: 'array', items: group },
          unsure: { anyOf: [{ type: 'string' }, { type: 'null' }], description: 'Why this line can\'t be read with confidence; null when it can.' }
        },
        required: ['line', 'name', 'groups', 'unsure'],
        additionalProperties: false
      }
    }
  },
  required: ['lines'],
  additionalProperties: false
}

export const readerSystem = 'You read strength-training logs a person typed after a workout, one exercise per line, ' +
  'like "Pec Fly: 155lbs, 2x8, 6; 140lbs, 7" (155 lbs for 2 sets of 8 and 1 set of 6, then 140 lbs for 7). ' +
  'A weight carries over to later sets until a new one is typed. "2x50lbs" means two dumbbells of 50 lbs: weight 50. ' +
  'Holds like "0:30" are seconds. Fix obvious typos in units ("lba" is lbs). A weight with no unit takes the unit ' +
  'used elsewhere in the log. Put warm-up sets, per-leg or left/right work, ranges ("40-80lbs") and anything else ' +
  'worth keeping in note. A weight worn for the whole workout (a weighted vest or belt named above the exercises) is ' +
  'the weight of the bodyweight exercises it covers: give it as their weight and say "weighted vest" in note. ' +
  'A line that only describes the workout is not an exercise: leave it out. Never guess a number that isn\'t written: when a line can\'t be read, say why in unsure. ' +
  'Return only the lines you are asked for.'

/**
 * The request for one workout: the whole text for context (a weighted vest mentioned at the top), and which lines
 * to read.
 * @param {string} text
 * @param {Array<{line: number, text: string}>} unread
 * @returns {{system: string, messages: Array<Object>, schema: Object}}
 */
export const readerRequest = (text, unread) => ({
  system: readerSystem,
  schema: readerSchema,
  messages: [{
    role: 'user',
    content: `The whole log, numbered:\n${String(text).split(/\r?\n/).map((line, index) => `${index}: ${line}`).join('\n')}\n\n` +
      `Read these lines: ${unread.map(each => each.line).join(', ')}`
  }]
})

// The numbers written in a line, and the seconds its m:ss times stand for
const numbersIn = text => {
  const found = new Set((String(text).match(/\d+(?:\.\d+)?/g) || []).map(Number))
  for (const [, minutes, seconds] of String(text).matchAll(/(\d+):([0-5]\d)/g)) found.add(Number(minutes) * 60 + Number(seconds))
  return found
}

/**
 * Check the model's lines against the text: each must be a line it was asked for, with at least one group, and every
 * weight, rep count, time and set count above 1 must be written in that line (or in a context line: a weighted vest
 * named at the top). Lines that pass are read; the rest are flagged with the reasons.
 * @param {Array<Object>} lines - the model's `lines`
 * @param {Array<{line: number, text: string}>} unread - the lines asked for
 * @param {Array<{line: number, text: string}>} [context] - the log's context lines (workoutText.contextLines)
 * @returns {{read: Array<Object>, flagged: Array<{line: number, text: string, reasons: string[], proposed: (Object|null)}>}}
 */
export const checkReaderLines = (lines, unread, context = []) => {
  const contextNumbers = numbersIn(context.map(each => each.text).join(' '))
  const asked = new Map(unread.map(each => [each.line, each.text]))
  const answered = new Map()
  const read = []
  const flagged = []
  for (const proposed of lines) {
    if (!asked.has(proposed.line) || answered.has(proposed.line)) continue
    answered.set(proposed.line, true)
    const text = asked.get(proposed.line)
    const numbers = new Set([...numbersIn(text), ...contextNumbers])
    const reasons = []
    if (proposed.unsure) reasons.push(`model unsure: ${proposed.unsure}`)
    if (!proposed.groups.length) reasons.push('no sets')
    proposed.groups.forEach((each, index) => {
      const check = (value, what) => {
        if (value !== null && value !== undefined && !numbers.has(value)) reasons.push(`set group ${index + 1}: ${what} ${value} isn't in the line`)
      }
      check(each.weight, 'weight')
      check(each.reps, 'reps')
      check(each.seconds, 'seconds')
      if (each.sets > 1) check(each.sets, 'sets')
      if (each.sets < 1) reasons.push(`set group ${index + 1}: no sets`)
      if (each.reps === null && each.seconds === null) reasons.push(`set group ${index + 1}: no reps or time`)
      if (each.weight !== null && !each.unit) reasons.push(`set group ${index + 1}: weight with no unit`)
    })
    if (reasons.length) flagged.push({ line: proposed.line, text, reasons, proposed })
    else read.push({ line: proposed.line, name: proposed.name, groups: proposed.groups })
  }
  for (const [line, text] of asked) {
    if (!answered.has(line)) flagged.push({ line, text, reasons: ['the model skipped it'], proposed: null })
  }
  return { read, flagged }
}

/**
 * Claude reading lines: one request per workout, structured output, no streaming (a log is short).
 * @param {Object} [options]
 * @param {Object} [options.client] - an Anthropic client; injectable for tests
 * @param {string} [options.model]
 * @param {string} [options.effort]
 * @returns {{name: string, read: function(string, Array): Promise<{lines: Array<Object>, usage: Object}>}}
 */
export const claudeReader = ({ client, model = READER.model, effort = READER.effort } = {}) => {
  let anthropic = client
  return {
    name: model,
    read: async (text, unread) => {
      if (!anthropic) {
        const { default: Anthropic } = await import('@anthropic-ai/sdk')
        anthropic = new Anthropic()
      }
      const { system, messages, schema } = readerRequest(text, unread)
      const message = await anthropic.messages.create({
        model,
        max_tokens: 8000,
        output_config: { effort, format: { type: 'json_schema', schema } },
        system,
        messages
      })
      const reply = message.content.filter(block => block.type === 'text').map(block => block.text).join('')
      let lines = []
      try {
        lines = JSON.parse(reply).lines || []
      } catch {}
      return { lines, usage: message.usage }
    }
  }
}
