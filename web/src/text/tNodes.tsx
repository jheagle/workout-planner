import type { ReactNode } from 'react'
import { Fragment } from 'react'
import type { TextKey } from './catalog'
import type { TextValues } from './t'
import { t } from './t'

/**
 * Like t, for a text with an element in it, such as a link in the middle of a sentence. Each language puts it where
 * its own sentence needs it.
 * @param key - Its name in the catalog.
 * @param nodes - The elements to fill in, by the name of their place.
 * @param values - The plain values, as in t.
 */
export const tNodes = (key: TextKey, nodes: Readonly<Record<string, ReactNode>>, values: TextValues = {}): ReactNode => t(key, values)
  .split(/\{(\w+)\}/)
  // Every second part is the name of a place
  .map((part, index) => <Fragment key={`${String(index)}-${part}`}>{index % 2 === 0 ? part : nodes[part]}</Fragment>)
