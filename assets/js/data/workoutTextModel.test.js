import { checkReaderLines, claudeReader, readerRequest } from './workoutTextModel.js'

const unread = [
  { line: 3, text: 'Dumbbell Deadlift: 2x100lbs, 3x8' },
  { line: 5, text: 'Side plank: 0:30 each side' },
  { line: 6, text: 'Seated Leg Extensions: 220lba, 3x10' }
]

describe('readerRequest', () => {
  test('numbers every line of the log and names the ones to read', () => {
    const { messages, schema } = readerRequest('Lower body\nLeg Press: 300lbs, 3x8', [{ line: 1, text: 'Leg Press: 300lbs, 3x8' }])
    expect(messages[0].content).toContain('0: Lower body\n1: Leg Press: 300lbs, 3x8')
    expect(messages[0].content).toContain('Read these lines: 1')
    expect(schema.required).toEqual(['lines'])
  })
})

describe('checkReaderLines', () => {
  test('keeps lines whose numbers are all written in the line, m:ss counting as seconds', () => {
    const lines = [
      { line: 3, name: 'Dumbbell Deadlift', groups: [{ sets: 3, reps: 8, seconds: null, weight: 100, unit: 'lbs', note: 'two dumbbells' }], unsure: null },
      { line: 5, name: 'Side plank', groups: [{ sets: 1, reps: null, seconds: 30, weight: null, unit: null, note: 'each side' }], unsure: null },
      { line: 6, name: 'Seated Leg Extensions', groups: [{ sets: 3, reps: 10, seconds: null, weight: 220, unit: 'lbs', note: null }], unsure: null }
    ]
    const { read, flagged } = checkReaderLines(lines, unread)
    expect(read.map(each => each.line)).toEqual([3, 5, 6])
    expect(flagged).toEqual([])
  })

  test('flags a number that isn\'t in the line, a weight with no unit, no reps or time, and doubt', () => {
    const lines = [
      { line: 3, name: 'Dumbbell Deadlift', groups: [{ sets: 3, reps: 8, seconds: null, weight: 200, unit: 'lbs', note: null }], unsure: null },
      { line: 6, name: 'Seated Leg Extensions', groups: [{ sets: 3, reps: 10, seconds: null, weight: 220, unit: null, note: null }], unsure: 'odd unit' },
      { line: 5, name: 'Side plank', groups: [{ sets: 1, reps: null, seconds: null, weight: null, unit: null, note: null }], unsure: null },
      { line: 9, name: 'Not asked', groups: [], unsure: null }
    ]
    const { read, flagged } = checkReaderLines(lines, unread)
    expect(read).toEqual([])
    expect(flagged.map(each => [each.line, each.reasons])).toEqual([
      [3, ['set group 1: weight 200 isn\'t in the line']],
      [6, ['model unsure: odd unit', 'set group 1: weight with no unit']],
      [5, ['set group 1: no reps or time']]
    ])
  })

  test('accepts a number from a context line, like a weighted vest', () => {
    const asked = [{ line: 2, text: 'Neutral grip pull-ups: 5x6' }]
    const lines = [{ line: 2, name: 'Neutral grip pull-ups', groups: [{ sets: 5, reps: 6, seconds: null, weight: 20, unit: 'lbs', note: 'weighted vest' }], unsure: null }]
    expect(checkReaderLines(lines, asked).flagged).toHaveLength(1)
    expect(checkReaderLines(lines, asked, [{ line: 1, text: 'With 20lbs(9kg) weighted vest' }]).read).toHaveLength(1)
  })
})

describe('claudeReader', () => {
  test('sends structured output and reads the lines back', async () => {
    const calls = []
    const client = {
      messages: {
        create: async request => {
          calls.push(request)
          return { content: [{ type: 'text', text: JSON.stringify({ lines: [{ line: 1, name: 'x', groups: [], unsure: null }] }) }], usage: { input_tokens: 10, output_tokens: 5 } }
        }
      }
    }
    const reply = await claudeReader({ client }).read('a\nb', [{ line: 1, text: 'b' }])
    expect(reply.lines[0].line).toBe(1)
    expect(reply.usage.output_tokens).toBe(5)
    expect(calls[0].model).toBe('claude-haiku-5-5')
    expect(calls[0].output_config.format.type).toBe('json_schema')
  })
})
