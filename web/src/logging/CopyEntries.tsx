import type { ReactNode } from 'react'
import { useState } from 'react'
import { entriesToText } from '../../../core/src/logging/entriesToText'
import type { SavedEntry } from '../../../core/src/logging/types'
import { listAllEntries } from '../data/entries/listAllEntries'
import { removeCopiedEntries } from '../data/entries/removeCopiedEntries'
import { listOwnExercises } from '../data/exercises/listOwnExercises'
import { t } from '../text/t'

const entriesOf = (count: number): string => t('copy.entries', { count })

/**
 * Copies every entry on this phone as text, to import on the computer (scripts/import-entries.js). They stay on the
 * phone until they're removed here, which is only offered after copying.
 */
export default function CopyEntries({ onRemoved }: { onRemoved: () => void }): ReactNode {
  const [copied, setCopied] = useState<SavedEntry[]>([])
  const [text, setText] = useState('')
  const [message, setMessage] = useState('')

  const copy = async (): Promise<void> => {
    setText('')
    setCopied([])
    try {
      const entries = await listAllEntries()
      if (entries.length === 0) {
        setMessage(t('copy.nothing'))
        return
      }
      const entriesText = entriesToText(entries, await listOwnExercises())
      setCopied(entries)
      try {
        await navigator.clipboard.writeText(entriesText)
        setMessage(t('copy.copied', { entries: entriesOf(entries.length) }))
      } catch {
        setText(entriesText)
        setMessage(t('copy.byHand'))
      }
    } catch {
      setMessage(t('copy.readFailed'))
    }
  }

  const remove = async (): Promise<void> => {
    if (!window.confirm(t('copy.confirmRemove', { entries: entriesOf(copied.length) }))) return
    try {
      const removed = await removeCopiedEntries(copied)
      onRemoved()
      setCopied([])
      setText('')
      setMessage(t(removed === copied.length ? 'copy.removed' : 'copy.removedSome', { entries: entriesOf(removed) }))
    } catch {
      setMessage(t('copy.removeFailed'))
    }
  }

  return <section className="card flex flex-col gap-4">
    <h2 className="text-lg font-semibold">{t('copy.title')}</h2>
    <button type="button" className="button-tint" onClick={() => { void copy() }}>{t('copy.all')}</button>
    <p role="status" className="empty:-mt-4">{message}</p>
    {text && <textarea aria-label={t('copy.text')} readOnly value={text} onFocus={event => { event.target.select() }} />}
    {copied.length > 0 && <button type="button" onClick={() => { void remove() }}>{t('copy.remove')}</button>}
  </section>
}
