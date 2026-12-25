// @vitest-environment node
import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { POLICY } from '../security/contentPolicy.ts'

const read = (file: string): Buffer => readFileSync(new URL(`../${file}`, import.meta.url))
/** A PNG has its size at a fixed place, right after its first header. */
const sizeOf = (file: string): string => {
  const png = read(`public/${file}`)
  expect(png.toString('latin1', 1, 4)).toBe('PNG')
  return `${String(png.readUInt32BE(16))}x${String(png.readUInt32BE(20))}`
}
const page = read('index.html').toString()

test('every icon the installed app uses is there, at the size it says', () => {
  const { icons } = JSON.parse(read('public/manifest.webmanifest').toString()) as { icons: { src: string, sizes: string }[] }
  expect(icons.length).toBeGreaterThan(0)
  for (const { src, sizes } of icons) expect(sizeOf(src)).toBe(sizes)
  expect(page).toContain('href="/icon-180.png"')
  expect(sizeOf('icon-180.png')).toBe('180x180')
  expect(POLICY).toContain("manifest-src 'self'")
})

test('a shared link has a picture at a full address, at the size it says', () => {
  const tag = (property: string) => new RegExp(`property="og:${property}" content="([^"]+)"`).exec(page)?.[1]
  const image = tag('image') ?? ''
  expect(image).toMatch(/^https:\/\//)
  expect(sizeOf(new URL(image).pathname.slice(1))).toBe(`${tag('image:width') ?? ''}x${tag('image:height') ?? ''}`)
})
