import { vi } from 'vitest'
import type { Rest } from '../rest/useRest'

/** A rest timer for tests that only checks what it's told. */
export const testRest = (): Rest => ({ end: undefined, next: undefined, start: vi.fn(), add: vi.fn(), stop: vi.fn(), setNext: vi.fn() })
