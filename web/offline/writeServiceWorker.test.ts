// @vitest-environment node
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { writeServiceWorker } from './writeServiceWorker.ts'

const template = "const VERSION = '__VERSION__'\nconst FILES = ['__FILES__']\n"
let folder = ''
const written = () => readFileSync(join(folder, 'sw.js'), 'utf8')

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'service-worker-'))
  mkdirSync(join(folder, 'data'))
  writeFileSync(join(folder, 'index.html'), '<p>page</p>')
  writeFileSync(join(folder, 'data', 'logging.json'), '[]')
})
afterEach(() => { rmSync(folder, { recursive: true }) })

test('lists every file of the build, and never itself', () => {
  writeServiceWorker(folder, template)
  expect(writeServiceWorker(folder, template)).toEqual(['data/logging.json', 'index.html'])
  expect(written()).toMatch(/^const VERSION = "[0-9a-f]{12}"\nconst FILES = \["data\/logging.json","index.html"\]\n$/)
})

test('the version changes only when a file does', () => {
  writeServiceWorker(folder, template)
  const first = written()
  writeServiceWorker(folder, template)
  expect(written()).toBe(first)
  writeFileSync(join(folder, 'data', 'logging.json'), '[{}]')
  writeServiceWorker(folder, template)
  expect(written()).not.toBe(first)
})
