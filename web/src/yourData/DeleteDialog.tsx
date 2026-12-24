import type { ReactNode } from 'react'
import { useEffect, useId, useRef, useState } from 'react'
import { saveBackupFile } from '../backup/saveBackupFile'
import { readLastBackup } from '../data/backup/lastBackup'
import { deleteAllData } from '../data/store/deleteAllData'

/** What to type. Capitals or not doesn't matter: phones start with one. */
const WORD = 'delete'

type DeleteDialogProps = {
  onClose: () => void,
  /** A backup was saved from here. */
  onBackup: () => void,
  /** Everything is gone. */
  onDeleted: () => void
}

/** The last stop before everything on this phone is deleted: a backup first, then typing the word. */
export default function DeleteDialog({ onClose, onBackup, onDeleted }: DeleteDialogProps): ReactNode {
  const id = useId()
  const dialog = useRef<HTMLDialogElement>(null)
  const [typed, setTyped] = useState('')
  const [message, setMessage] = useState('')
  const [problem, setProblem] = useState('')
  const [deleting, setDeleting] = useState(false)
  const last = readLastBackup()

  useEffect(() => { if (!dialog.current?.open) dialog.current?.showModal() }, [])

  const backUp = async (): Promise<void> => {
    setProblem('')
    try {
      await saveBackupFile()
      onBackup()
      setMessage('Backup made. Check that you can find the file before you go on.')
    } catch {
      setProblem("Couldn't make the backup, so don't delete anything yet.")
    }
  }

  const deleteAll = async (): Promise<void> => {
    if (deleting) return
    if (typed.trim().toLowerCase() !== WORD) {
      setProblem(`Type "${WORD}" first.`)
      return
    }
    setProblem('')
    setDeleting(true)
    try {
      await deleteAllData()
      onDeleted()
    } catch {
      setProblem("Couldn't delete everything. Try again.")
      setDeleting(false)
    }
  }

  return <dialog ref={dialog} aria-labelledby={`${id}-heading`} onClose={onClose} className="m-auto w-[calc(100%-2rem)] max-w-md rounded-lg p-4 backdrop:bg-black/60">
    <form className="grid gap-4" onSubmit={event => { event.preventDefault(); void deleteAll() }}>
      <h2 id={`${id}-heading`} className="text-xl font-semibold">Delete all your data?</h2>
      <p>Everything you logged or put back on this phone will be gone, and the app starts over. We can't bring it back: only a backup can.</p>
      <p className="font-semibold">{last ? `Your last backup is from ${last}. Anything newer isn't in it.` : "You haven't made a backup on this phone."}</p>
      <button type="button" className="font-semibold" onClick={() => { void backUp() }}>Save a backup first</button>
      <p role="status">{message}</p>
      <div>
        <label htmlFor={`${id}-word`}>To go on, type "{WORD}"</label>
        <input id={`${id}-word`} type="text" autoComplete="off" autoCapitalize="none" className="w-full" value={typed} onChange={event => { setTyped(event.target.value) }} />
      </div>
      <p role="alert" className="font-semibold">{problem}</p>
      <div className="flex flex-wrap justify-between gap-4">
        <button type="button" onClick={onClose}>Cancel</button>
        <button type="submit" aria-disabled={deleting} className="border-red-700 bg-red-700 font-semibold text-white">Delete everything</button>
      </div>
    </form>
  </dialog>
}
