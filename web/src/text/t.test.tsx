import { cleanup, render } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import type { TextKey } from './catalog'
import { t } from './t'
import { tNodes } from './tNodes'

vi.mock('./catalog', () => ({
  catalog: { plain: 'Skip', filled: 'Hi {name}, {name}!', sets: { one: '{count} set', other: '{count} sets' }, linked: 'See {link}, {name}.' }
}))
afterEach(cleanup)
const key = (name: string) => name as TextKey

test('fills in every place, and leaves one with no value', () => {
  expect(t(key('plain'))).toBe('Skip')
  expect(t(key('filled'), { name: 'Joshua' })).toBe('Hi Joshua, Joshua!')
  expect(t(key('filled'))).toBe('Hi {name}, {name}!')
})

test('picks the plural by count, and writes the number', () => {
  expect([0, 1, 1200].map(count => t(key('sets'), { count }))).toEqual(['0 sets', '1 set', '1,200 sets'])
})

test('puts an element in a sentence', () => {
  const { container } = render(<p>{tNodes(key('linked'), { link: <a href="#privacy">this</a> }, { name: 'Joshua' })}</p>)
  expect(container.innerHTML).toBe('<p>See <a href="#privacy">this</a>, Joshua.</p>')
})
