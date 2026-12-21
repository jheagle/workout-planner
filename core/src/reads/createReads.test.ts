// @vitest-environment node
import { query, quote } from 'json-fs-query'
import { describe, expect, test } from 'vitest'
import { createReads } from './createReads.ts'

describe('createReads', () => {
  test('gives every read, run with the query and quote it was given', () => {
    const reads = createReads({ query, quote })
    expect(Object.keys(reads).sort()).toEqual([
      'getExercisesForMuscle',
      'getLastSession',
      'getMusclePriority',
      'getPlannedDays',
      'quoteId'
    ])
    expect(reads.quoteId("it's")).toBe(quote("it's"))
  })
})
