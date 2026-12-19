import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, sep } from 'node:path'

const NAME = 'sw.js'

/**
 * Write sw.js into a finished build: the service worker that keeps every file of it on the device. Its version comes
 * from the files' contents, so a build that changed nothing isn't downloaded again.
 * @param folder - The build's folder.
 * @param template - The service worker's code, with '__VERSION__' and ['__FILES__'] to fill in.
 * @returns The files it keeps, relative to the folder.
 */
export const writeServiceWorker = (folder: string, template: string): string[] => {
  const files = readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter(entry => entry.isFile())
    .map(entry => join(entry.parentPath, entry.name).slice(join(folder, sep).length).split(sep).join('/'))
    .filter(file => file !== NAME)
    .sort()
  const hash = createHash('sha256').update(template)
  for (const file of files) hash.update(file).update(readFileSync(join(folder, file)))
  const code = template
    .replace("'__VERSION__'", () => JSON.stringify(hash.digest('hex').slice(0, 12)))
    .replace("['__FILES__']", () => JSON.stringify(files))
  writeFileSync(join(folder, NAME), code)
  return files
}
