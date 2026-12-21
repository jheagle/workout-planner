import { describe, expect, test } from 'vitest'
import { makeQuoteId, type applyQuote } from './makeQuoteId.ts'
import type { UUID } from '../records/types.ts'

describe('makeQuoteId', () => {
    test('returns quoteId function and applys callback', () => {
        const quoteFn: applyQuote = (phrase: string) => phrase
        const quoteId = makeQuoteId(quoteFn)
        const some_id: UUID = '53sd2-3w284-2sf59-12s14-sdf45'
        expect(quoteId(some_id)).toEqual(some_id)
    })
})
