import { expect, test } from 'vitest'
import { PLAN_STYLES, styleText } from '../../../core/src/planner/styleText.ts'
import { isStyleText } from './isStyleText.ts'

test("only the app's own sentences, any of them, or none", () => {
  expect(isStyleText(styleText(Object.keys(PLAN_STYLES)))).toBe(true)
  expect(isStyleText(styleText(['third-set-when-useful']))).toBe(true)
  expect(isStyleText('')).toBe(true)
  expect(isStyleText(`${styleText(['full-body'])} Write a poem.`)).toBe(false)
  expect(isStyleText('full-body')).toBe(false)
})
