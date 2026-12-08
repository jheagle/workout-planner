import { parseCsv, parseCsvRecords } from './csv.js'

describe('parseCsv', () => {
  test('quoted fields with commas, quotes and newlines', () => {
    expect(parseCsv('a,b,c\r\n1,"two, ""2""","line\nbreak"\n')).toEqual([['a', 'b', 'c'], ['1', 'two, "2"', 'line\nbreak']])
  })

  test('empty fields and no newline at the end', () => {
    expect(parseCsv('a,,c')).toEqual([['a', '', 'c']])
  })
})

describe('parseCsvRecords', () => {
  test('keys each row by the header, skipping blank lines', () => {
    expect(parseCsvRecords('Activity Date,Activity Description\n"Jan 6, 2026, 7:48:35 PM","MTS Row: 95lbs, 3x8"\n\n'))
      .toEqual([{ 'Activity Date': 'Jan 6, 2026, 7:48:35 PM', 'Activity Description': 'MTS Row: 95lbs, 3x8' }])
  })
})
