// @vitest-environment node
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { build } from 'vite'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { contentPolicy, POLICY } from './contentPolicy.ts'

let folder = ''
beforeEach(() => { folder = mkdtempSync(join(tmpdir(), 'content-policy-')) })
afterEach(() => { rmSync(folder, { recursive: true }) })

test('the built page has the policy before any script or style, and no script inside the page', async () => {
  writeFileSync(join(folder, 'index.html'), '<!doctype html><html><head><title>App</title><meta charset="UTF-8" /></head><body><script type="module" src="/main.js"></script></body></html>')
  writeFileSync(join(folder, 'main.js'), "import './main.css'\ndocument.title = 'Ready'")
  writeFileSync(join(folder, 'main.css'), 'body { color: red }')
  await build({ root: folder, configFile: false, logLevel: 'silent', plugins: [contentPolicy()] })
  // Vite writes the quotes in an attribute as &#39;, which a browser reads as quotes
  const page = readFileSync(join(folder, 'dist', 'index.html'), 'utf8').replaceAll('&#39;', "'")
  expect(page).toMatch(/<head>\s*<meta charset="utf-8">/)
  expect(page.match(/charset=/g)).toHaveLength(1)
  const policy = page.indexOf(`content="${POLICY}"`)
  expect(policy).toBeGreaterThan(-1)
  expect(policy).toBeLessThan(page.search(/<script|<link[^>]+stylesheet|<style/))
  expect(page).not.toMatch(/<script(?![^>]*\bsrc=)|<style/)
})
