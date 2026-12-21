import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { Plugin } from 'vite'
import { writeServiceWorker } from './writeServiceWorker.ts'

/** A Vite plugin that adds the service worker to a build, once all its files (public/ too) are written. */
export const offline = (): Plugin => {
  let folder = ''
  return {
    name: 'offline',
    apply: 'build',
    configResolved: config => { folder = resolve(config.root, config.build.outDir) },
    writeBundle: {
      order: 'post',
      handler: () => { writeServiceWorker(folder, readFileSync(new URL('serviceWorker.js', import.meta.url), 'utf8')) }
    }
  }
}
