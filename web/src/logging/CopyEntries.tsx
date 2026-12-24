import type { ReactNode } from 'react'
import { useState } from 'react'
import { entriesToText } from '../../../core/src/logging/entriesToText'
import type { SavedEntry } from '../../../core/src/logging/types'
import { listAllEntries } from '../data/entries/listAllEntries'
import { removeCopiedEntries } from '../data/entries/removeCopiedEntries'
import { listOwnExercises } from '../data/exercises/listOwnExercises'

const count = (entries: number): string => entries === 1 ? '1 entry' : `${String(entries)} entries`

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
        setMessage('Nothing to copy yet.')
        return
      }
      const entriesText = entriesToText(entries, await listOwnExercises())
      setCopied(entries)
      try {
        await navigator.clipboard.writeText(entriesText)
        setMessage(`Copied ${count(entries.length)}.`)
      } catch {
        setText(entriesText)
        setMessage("Couldn't copy by itself. Select the text below and copy it.")
      }
    } catch {
      setMessage("Couldn't read the entries on this phone.")
    }
  }

  const remove = async (): Promise<void> => {
    if (!window.confirm(`Remove ${count(copied.length)} from this phone? Check that the copy is saved somewhere first.`)) return
    try {
      const removed = await removeCopiedEntries(copied)
      onRemoved()
      setCopied([])
      setText('')
      setMessage(removed === copied.length
        ? `Removed ${count(removed)}.`
        : `Removed ${count(removed)}. The ones changed since you copied them are still here.`)
    } catch {
      setMessage("Couldn't remove the entries.")
    }
  }

  return <section className="grid justify-items-start gap-4">
    <h2 className="text-xl font-semibold">Copy workouts to the computer</h2>
    <button type="button" onClick={() => { void copy() }}>Copy all entries</button>
    <p role="status">{message}</p>
    {text && <textarea aria-label="Copied entries" readOnly value={text} onFocus={event => { event.target.select() }} />}
    {copied.length > 0 && <button type="button" onClick={() => { void remove() }}>Remove copied entries from this phone</button>}
  </section>
}
