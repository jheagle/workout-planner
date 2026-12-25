import type { Text, TextKey } from './catalog'
import { catalog } from './catalog'
import { LOCALE } from './locale'

/** What fills the places in a text. Numbers are written the way the language does. */
export type TextValues = Readonly<Record<string, string | number>>

const plurals = new Intl.PluralRules(LOCALE)
const numbers = new Intl.NumberFormat(LOCALE)

/**
 * The text by this name, in the app's language. All text for people comes from here, so it can be translated.
 * @param key - Its name in the catalog.
 * @param values - What to fill in: { app: 'Relevo Fit' } for {app}. A plural is picked by count. A place with no value
 * is left as it is.
 */
export const t = (key: TextKey, values: TextValues = {}): string => {
  const text: Text = catalog[key]
  const form = typeof text === 'string' ? text : text[plurals.select(Number(values.count))] ?? text.other
  return form.replace(/\{(\w+)\}/g, (place, name: string) => {
    const value = values[name]
    return value === undefined ? place : typeof value === 'number' ? numbers.format(value) : value
  })
}
