import { readGarminWeights } from './garminWeights.js'

const weighIn = (calendarDate, grams) => ({ metaData: { calendarDate }, weight: { weight: grams, sourceType: 'MANUAL' } })

describe('readGarminWeights', () => {
  test('one entry a day, the day\'s last weigh-in, in kg to 0.1, oldest first', () => {
    expect(readGarminWeights([
      weighIn('2026-11-23T07:59:05.419', 74300),
      weighIn('2026-11-20T07:10:00.000', 74000),
      weighIn('2026-11-20T21:00:00.000', 74550)
    ])).toEqual([
      { date: '2026-11-20', weight: '74.6', unit: 'kg', source: 'garmin' },
      { date: '2026-11-23', weight: '74.3', unit: 'kg', source: 'garmin' }
    ])
  })

  test('skips entries without a weight (profile changes, cleared values)', () => {
    expect(readGarminWeights([
      { metaData: { calendarDate: '2024-08-29T17:42:16.875' }, userSetNullForWeight: true },
      { metaData: { calendarDate: '2024-08-30T08:00:00.000' }, weight: { weight: null } },
      weighIn('2024-08-31T08:00:00.000', 67900)
    ])).toEqual([{ date: '2024-08-31', weight: '67.9', unit: 'kg', source: 'garmin' }])
  })
})
