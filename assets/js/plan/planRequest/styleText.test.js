import { PLAN_STYLES, styleText } from './styleText.js'
import { joshuaProfile } from '../gymProfile.js'

describe('styleText', () => {
  test('the sentences of the words, in order; nothing for none', () => {
    expect(styleText(['two-hard-sets', 'full-body'])).toBe(`${PLAN_STYLES['two-hard-sets']} ${PLAN_STYLES['full-body']}`)
    expect(styleText([])).toBe('')
    expect(styleText()).toBe('')
  })

  test('free text and unknown words are refused, not sent', () => {
    expect(() => styleText('I hurt my knee')).toThrow('must be a list of words')
    expect(() => styleText(['my knee'])).toThrow('isn\'t a training style')
    expect(() => styleText(['toString'])).toThrow('isn\'t a training style')
  })

  test('Joshua\'s profile uses known words', () => {
    expect(styleText(joshuaProfile.style)).toContain('Full body every session.')
  })
})
