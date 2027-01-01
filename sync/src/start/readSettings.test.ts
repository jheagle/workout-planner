import { expect, test } from 'vitest'
import { readSettings } from './readSettings.ts'

const all = { APP_ADDRESS: 'https://app.example/', MAIL_FOLDER: '/mail', TESTERS: 'Ann@Example.com, bob@example.com,' }

test('reads the settings', () => {
  expect(readSettings(all)).toEqual({
    app: 'https://app.example', port: 3200, mailFolder: '/mail', testers: new Set(['ann@example.com', 'bob@example.com']), planKey: null
  })
  expect(readSettings({ ...all, APP_ADDRESS: 'http://localhost:5173', PORT: '80' })).toMatchObject({ app: 'http://localhost:5173', port: 80 })
  expect(readSettings({ ...all, ANTHROPIC_API_KEY: ' key ' }).planKey).toBe('key')
  // What compose passes on when it isn't in .env
  expect(readSettings({ ...all, ANTHROPIC_API_KEY: '' }).planKey).toBeNull()
})

test.each([
  ['APP_ADDRESS', undefined], ['APP_ADDRESS', 'app.example'], ['APP_ADDRESS', 'http://app.example'],
  ['MAIL_FOLDER', ''], ['TESTERS', undefined], ['TESTERS', ' , '], ['TESTERS', 'ann'], ['PORT', 'http'], ['PORT', '70000']
])('does not start with %s %j', (name, value) => {
  expect(() => readSettings({ ...all, [name]: value })).toThrow()
})
